const mongoose = require("mongoose");
const BankAccount = require("../models/BankAccount");
const Beneficiary = require("../models/Beneficiary");
const Transaction = require("../models/Transaction");
const { TRANSACTION_TYPES, TRANSACTION_DIRECTIONS } = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const { generateTransactionRef, findAuthorizedAccount } = require("../utils/accountHelpers");
const { checkDailyLimits } = require("../utils/transactionLimits");
const { notifyUser } = require("../utils/notificationService");
const { formatReceiptText, formatStatementText } = require("../utils/statementFormatter");

const SORT_OPTIONS = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    amount_desc: { amount: -1, createdAt: -1 },
    amount_asc: { amount: 1, createdAt: -1 }
};

function parsePositiveAmount(rawAmount) {
    const parsed = Number(rawAmount);
    const rounded = Math.round(parsed * 100) / 100;
    if (!Number.isFinite(parsed) || rounded < 0.01) {
        return null;
    }
    return rounded;
}

function parseBoundaryDate(rawValue, isEndOfDay) {
    const text = String(rawValue).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        return new Date(`${text}T${isEndOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
    }
    return new Date(text);
}

async function buildTransactionQuery(query) {
    const filter = {};

    if (query.type) {
        if (!TRANSACTION_TYPES.includes(query.type)) {
            return { error: `type must be one of: ${TRANSACTION_TYPES.join(", ")}` };
        }
        filter.type = query.type;
    }

    if (query.direction) {
        if (!TRANSACTION_DIRECTIONS.includes(query.direction)) {
            return { error: `direction must be one of: ${TRANSACTION_DIRECTIONS.join(", ")}` };
        }
        filter.direction = query.direction;
    }

    if (query.startDate || query.endDate) {
        filter.createdAt = {};
        if (query.startDate) {
            const start = parseBoundaryDate(query.startDate, false);
            if (Number.isNaN(start.getTime())) {
                return { error: "Invalid startDate" };
            }
            filter.createdAt.$gte = start;
        }
        if (query.endDate) {
            const end = parseBoundaryDate(query.endDate, true);
            if (Number.isNaN(end.getTime())) {
                return { error: "Invalid endDate" };
            }
            filter.createdAt.$lte = end;
        }
        if (filter.createdAt.$gte && filter.createdAt.$lte && filter.createdAt.$gte > filter.createdAt.$lte) {
            return { error: "startDate cannot be after endDate" };
        }
    }

    if (query.minAmount !== undefined && query.minAmount !== "") {
        const min = Number(query.minAmount);
        if (!Number.isFinite(min) || min < 0) {
            return { error: "minAmount must be a non-negative number" };
        }
        filter.amount = { ...(filter.amount || {}), $gte: min };
    }

    if (query.maxAmount !== undefined && query.maxAmount !== "") {
        const max = Number(query.maxAmount);
        if (!Number.isFinite(max) || max < 0) {
            return { error: "maxAmount must be a non-negative number" };
        }
        filter.amount = { ...(filter.amount || {}), $lte: max };
    }

    if (
        filter.amount &&
        filter.amount.$gte !== undefined &&
        filter.amount.$lte !== undefined &&
        filter.amount.$gte > filter.amount.$lte
    ) {
        return { error: "minAmount cannot exceed maxAmount" };
    }

    const searchText = String(query.search || query.q || "").trim();
    if (searchText) {
        const safeSearch = searchText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(safeSearch, "i");
        const matchingAccounts = await BankAccount.find({ accountNumber: pattern }, "_id").lean();
        const matchingAccountIds = matchingAccounts.map((acc) => acc._id);

        const orClauses = [
            { referenceId: pattern },
            { description: pattern }
        ];
        if (matchingAccountIds.length > 0) {
            orClauses.push(
                { account: { $in: matchingAccountIds } },
                { relatedAccount: { $in: matchingAccountIds } }
            );
        }
        filter.$or = orClauses;
    }

    const sortKey = query.sort && SORT_OPTIONS[query.sort] ? query.sort : "newest";
    if (query.sort && !SORT_OPTIONS[query.sort]) {
        return { error: `sort must be one of: ${Object.keys(SORT_OPTIONS).join(", ")}` };
    }

    const parsedPage = query.page ? Number(query.page) : 1;
    const parsedLimit = query.limit ? Number(query.limit) : 100;
    const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 200) : 100;

    return {
        filter,
        sort: SORT_OPTIONS[sortKey],
        page,
        limit
    };
}

async function computeSummary(filter) {
    const grouped = await Transaction.aggregate([
        { $match: filter },
        {
            $group: {
                _id: "$direction",
                total: { $sum: "$amount" },
                count: { $sum: 1 }
            }
        }
    ]);

    let totalCredits = 0;
    let totalDebits = 0;
    for (const row of grouped) {
        if (row._id === "credit") totalCredits = Math.round(row.total * 100) / 100;
        if (row._id === "debit") totalDebits = Math.round(row.total * 100) / 100;
    }

    return {
        totalCredits,
        totalDebits,
        netAmount: Math.round((totalCredits - totalDebits) * 100) / 100
    };
}

function escapeCsvCell(value) {
    const str = String(value ?? "");
    const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
    if (/[",\r\n]/.test(safe)) {
        return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
}

function buildStatementCsv(transactions) {
    const headers = [
        "Date",
        "Reference ID",
        "Account Number",
        "Account Type",
        "Type",
        "Direction",
        "Amount",
        "Currency",
        "Balance After",
        "Related Account",
        "Description",
        "Performed By"
    ];

    const rows = transactions.map((tx) => [
        tx.createdAt ? new Date(tx.createdAt).toISOString() : "",
        tx.referenceId,
        tx.account?.accountNumber || "",
        tx.account?.accountType || "",
        tx.type,
        tx.direction,
        Number(tx.amount).toFixed(2),
        tx.currency,
        Number(tx.balanceAfter).toFixed(2),
        tx.relatedAccount?.accountNumber || "",
        tx.description || "",
        tx.performedBy?.name || ""
    ]);

    return [headers, ...rows]
        .map((row) => row.map(escapeCsvCell).join(","))
        .join("\r\n");
}

exports.deposit = async (req, res) => {
    try {
        const { accountId, amount: rawAmount, description = "Cash deposit" } = req.body;
        const amount = parsePositiveAmount(rawAmount);

        if (!amount) {
            return res.status(400).json({
                message: "Amount must be at least 0.01"
            });
        }

        const result = await findAuthorizedAccount(accountId, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        if (result.account.status !== "active") {
            return res.status(400).json({
                message: "Account must be active to make a deposit"
            });
        }

        const updatedAccount = await BankAccount.findOneAndUpdate(
            { _id: result.account._id, status: "active" },
            { $inc: { balance: amount } },
            { returnDocument: "after" }
        );

        if (!updatedAccount) {
            return res.status(400).json({
                message: "Account is no longer active"
            });
        }

        const transaction = await Transaction.create({
            referenceId: generateTransactionRef(),
            account: updatedAccount._id,
            type: "deposit",
            direction: "credit",
            amount,
            balanceAfter: Math.round(updatedAccount.balance * 100) / 100,
            currency: updatedAccount.currency,
            description: String(description).trim() || "Cash deposit",
            performedBy: req.user._id
        });

        await AuditLog.create({
            action: "TRANSACTION_CREATED",
            actor: req.user._id,
            targetUser: result.account.customer._id,
            details: {
                referenceId: transaction.referenceId,
                type: "deposit",
                accountNumber: updatedAccount.accountNumber,
                amount
            }
        });

        await notifyUser({
            userId: result.account.customer._id,
            email: result.account.customer.email,
            title: "Deposit Credited",
            message: `${updatedAccount.currency} ${amount.toFixed(2)} was deposited into ${updatedAccount.accountNumber}. New balance: ${updatedAccount.currency} ${transaction.balanceAfter.toFixed(2)}.`,
            type: "transaction",
            metadata: { referenceId: transaction.referenceId, transactionId: transaction._id }
        });

        res.status(201).json({
            message: "Deposit successful",
            balance: transaction.balanceAfter,
            transaction
        });
    } catch (error) {
        res.status(500).json({
            message: "Deposit failed"
        });
    }
};

exports.withdraw = async (req, res) => {
    try {
        const { accountId, amount: rawAmount, description = "Cash withdrawal" } = req.body;
        const amount = parsePositiveAmount(rawAmount);

        if (!amount) {
            return res.status(400).json({
                message: "Amount must be at least 0.01"
            });
        }

        const result = await findAuthorizedAccount(accountId, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        if (result.account.status !== "active") {
            return res.status(400).json({
                message: "Account must be active to make a withdrawal"
            });
        }

        const limitCheck = await checkDailyLimits(result.account, amount, "withdrawal");
        if (!limitCheck.allowed) {
            return res.status(400).json({
                message: limitCheck.message
            });
        }

        const updatedAccount = await BankAccount.findOneAndUpdate(
            { _id: result.account._id, status: "active", balance: { $gte: amount } },
            { $inc: { balance: -amount } },
            { returnDocument: "after" }
        );

        if (!updatedAccount) {
            return res.status(400).json({
                message: "Insufficient balance"
            });
        }

        const transaction = await Transaction.create({
            referenceId: generateTransactionRef(),
            account: updatedAccount._id,
            type: "withdrawal",
            direction: "debit",
            amount,
            balanceAfter: Math.round(updatedAccount.balance * 100) / 100,
            currency: updatedAccount.currency,
            description: String(description).trim() || "Cash withdrawal",
            performedBy: req.user._id
        });

        await AuditLog.create({
            action: "TRANSACTION_CREATED",
            actor: req.user._id,
            targetUser: result.account.customer._id,
            details: {
                referenceId: transaction.referenceId,
                type: "withdrawal",
                accountNumber: updatedAccount.accountNumber,
                amount
            }
        });

        await notifyUser({
            userId: result.account.customer._id,
            email: result.account.customer.email,
            title: "Withdrawal Alert",
            message: `${updatedAccount.currency} ${amount.toFixed(2)} was withdrawn from ${updatedAccount.accountNumber}. Remaining balance: ${updatedAccount.currency} ${transaction.balanceAfter.toFixed(2)}.`,
            type: "transaction",
            metadata: { referenceId: transaction.referenceId, transactionId: transaction._id }
        });

        res.status(201).json({
            message: "Withdrawal successful",
            balance: transaction.balanceAfter,
            transaction
        });
    } catch (error) {
        res.status(500).json({
            message: "Withdrawal failed"
        });
    }
};

exports.transfer = async (req, res) => {
    try {
        const {
            fromAccountId,
            toAccountId,
            toAccountNumber,
            beneficiaryId,
            amount: rawAmount,
            description = "Fund transfer"
        } = req.body;

        const amount = parsePositiveAmount(rawAmount);
        if (!amount) {
            return res.status(400).json({
                message: "Amount must be at least 0.01"
            });
        }

        const sourceResult = await findAuthorizedAccount(fromAccountId, req.user);
        if (sourceResult.errorStatus) {
            return res.status(sourceResult.errorStatus).json({
                message: sourceResult.errorMessage
            });
        }

        const fromAccount = sourceResult.account;
        if (fromAccount.status !== "active") {
            return res.status(400).json({
                message: "Source account must be active"
            });
        }

        const limitCheck = await checkDailyLimits(fromAccount, amount, "transfer");
        if (!limitCheck.allowed) {
            return res.status(400).json({
                message: limitCheck.message
            });
        }

        let toAccount = null;
        let usedBeneficiary = null;

        if (beneficiaryId) {
            if (!mongoose.isValidObjectId(beneficiaryId)) {
                return res.status(400).json({
                    message: "Invalid beneficiary ID"
                });
            }

            usedBeneficiary = await Beneficiary.findById(beneficiaryId);
            if (!usedBeneficiary) {
                return res.status(404).json({
                    message: "Beneficiary not found"
                });
            }

            const expectedOwner = req.user.role === "customer"
                ? String(req.user._id)
                : String(fromAccount.customer._id);

            if (String(usedBeneficiary.owner) !== expectedOwner) {
                return res.status(403).json({
                    message: "You do not have permission to use this beneficiary"
                });
            }

            toAccount = await BankAccount.findById(usedBeneficiary.bankAccount).populate("customer", "name email");
        } else if (toAccountId) {
            if (!mongoose.isValidObjectId(toAccountId)) {
                return res.status(400).json({
                    message: "Invalid destination account ID"
                });
            }
            toAccount = await BankAccount.findById(toAccountId).populate("customer", "name email");
        } else if (toAccountNumber) {
            toAccount = await BankAccount.findOne({
                accountNumber: String(toAccountNumber).trim().toUpperCase()
            }).populate("customer", "name email");
        } else {
            return res.status(400).json({
                message: "Provide beneficiaryId, toAccountNumber, or toAccountId"
            });
        }

        if (!toAccount) {
            return res.status(404).json({
                message: "Destination account not found"
            });
        }

        if (String(fromAccount._id) === String(toAccount._id)) {
            return res.status(400).json({
                message: "Cannot transfer to the same account"
            });
        }

        if (toAccount.status !== "active") {
            return res.status(400).json({
                message: "Destination account must be active"
            });
        }

        if (fromAccount.currency !== toAccount.currency) {
            return res.status(400).json({
                message: "Currency mismatch between accounts"
            });
        }

        const debitedAccount = await BankAccount.findOneAndUpdate(
            { _id: fromAccount._id, status: "active", balance: { $gte: amount } },
            { $inc: { balance: -amount } },
            { returnDocument: "after" }
        );

        if (!debitedAccount) {
            return res.status(400).json({
                message: "Insufficient balance"
            });
        }

        const creditedAccount = await BankAccount.findOneAndUpdate(
            { _id: toAccount._id, status: "active" },
            { $inc: { balance: amount } },
            { returnDocument: "after" }
        );

        if (!creditedAccount) {
            await BankAccount.findByIdAndUpdate(fromAccount._id, { $inc: { balance: amount } });
            return res.status(400).json({
                message: "Destination account is no longer active"
            });
        }

        const referenceId = generateTransactionRef();
        const defaultNote = usedBeneficiary
            ? `Transfer to ${usedBeneficiary.nickname}`
            : "Fund transfer";
        const cleanDescription = String(description || "").trim() || defaultNote;

        const [debitTransaction, creditTransaction] = await Transaction.create([
            {
                referenceId,
                account: debitedAccount._id,
                relatedAccount: creditedAccount._id,
                type: "transfer",
                direction: "debit",
                amount,
                balanceAfter: Math.round(debitedAccount.balance * 100) / 100,
                currency: debitedAccount.currency,
                description: cleanDescription,
                performedBy: req.user._id
            },
            {
                referenceId,
                account: creditedAccount._id,
                relatedAccount: debitedAccount._id,
                type: "transfer",
                direction: "credit",
                amount,
                balanceAfter: Math.round(creditedAccount.balance * 100) / 100,
                currency: creditedAccount.currency,
                description: cleanDescription,
                performedBy: req.user._id
            }
        ]);

        await AuditLog.create({
            action: "TRANSACTION_CREATED",
            actor: req.user._id,
            targetUser: fromAccount.customer._id,
            details: {
                referenceId,
                type: "transfer",
                fromAccountNumber: debitedAccount.accountNumber,
                toAccountNumber: creditedAccount.accountNumber,
                amount,
                ...(usedBeneficiary ? { beneficiaryId: usedBeneficiary._id, beneficiaryNickname: usedBeneficiary.nickname } : {})
            }
        });

        await Promise.all([
            notifyUser({
                userId: fromAccount.customer._id,
                email: fromAccount.customer.email,
                title: "Transfer Sent",
                message: `${debitedAccount.currency} ${amount.toFixed(2)} transferred from ${debitedAccount.accountNumber} to ${creditedAccount.accountNumber}. Ref: ${referenceId}.`,
                type: "transaction",
                metadata: { referenceId, transactionId: debitTransaction._id }
            }),
            notifyUser({
                userId: toAccount.customer._id,
                email: toAccount.customer.email,
                title: "Transfer Received",
                message: `${creditedAccount.currency} ${amount.toFixed(2)} received into ${creditedAccount.accountNumber} from ${debitedAccount.accountNumber}. Ref: ${referenceId}.`,
                type: "transaction",
                metadata: { referenceId, transactionId: creditTransaction._id }
            })
        ]);

        res.status(201).json({
            message: "Transfer successful",
            referenceId,
            fromBalance: debitTransaction.balanceAfter,
            transaction: debitTransaction
        });
    } catch (error) {
        res.status(500).json({
            message: "Transfer failed"
        });
    }
};

exports.getAccountTransactions = async (req, res) => {
    try {
        const result = await findAuthorizedAccount(req.params.id, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        const parsed = await buildTransactionQuery(req.query);
        if (parsed.error) {
            return res.status(400).json({
                message: parsed.error
            });
        }

        const filter = {
            ...parsed.filter,
            account: result.account._id
        };

        const skip = (parsed.page - 1) * parsed.limit;

        const [totalCount, transactions, summary] = await Promise.all([
            Transaction.countDocuments(filter),
            Transaction.find(filter)
                .sort(parsed.sort)
                .skip(skip)
                .limit(parsed.limit)
                .populate("account", "accountNumber accountType customer")
                .populate("relatedAccount", "accountNumber accountType")
                .populate("performedBy", "name email role"),
            computeSummary(filter)
        ]);

        res.status(200).json({
            account: {
                id: result.account._id,
                accountNumber: result.account.accountNumber,
                accountType: result.account.accountType,
                balance: result.account.balance,
                currency: result.account.currency,
                status: result.account.status
            },
            count: transactions.length,
            totalCount,
            page: parsed.page,
            totalPages: Math.max(1, Math.ceil(totalCount / parsed.limit)),
            summary,
            transactions
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve account transactions"
        });
    }
};

exports.listTransactions = async (req, res) => {
    try {
        const parsed = await buildTransactionQuery(req.query);
        if (parsed.error) {
            return res.status(400).json({
                message: parsed.error
            });
        }

        const filter = { ...parsed.filter };

        if (req.user.role === "customer") {
            const customerAccounts = await BankAccount.find({ customer: req.user._id }, "_id");
            const accountIds = customerAccounts.map((acc) => acc._id);

            if (req.query.accountId) {
                const requestedId = String(req.query.accountId);
                const ownsAccount = accountIds.some((id) => String(id) === requestedId);
                if (!ownsAccount) {
                    return res.status(403).json({
                        message: "You do not have permission to access this account"
                    });
                }
                filter.account = new mongoose.Types.ObjectId(requestedId);
            } else {
                filter.account = { $in: accountIds };
            }
        } else if (req.query.accountId) {
            if (!mongoose.isValidObjectId(req.query.accountId)) {
                return res.status(400).json({
                    message: "Invalid accountId filter"
                });
            }
            filter.account = new mongoose.Types.ObjectId(req.query.accountId);
        }

        const skip = (parsed.page - 1) * parsed.limit;

        const [totalCount, transactions, summary] = await Promise.all([
            Transaction.countDocuments(filter),
            Transaction.find(filter)
                .sort(parsed.sort)
                .skip(skip)
                .limit(parsed.limit)
                .populate("account", "accountNumber accountType customer")
                .populate("relatedAccount", "accountNumber accountType")
                .populate("performedBy", "name email role"),
            computeSummary(filter)
        ]);

        res.status(200).json({
            count: transactions.length,
            totalCount,
            page: parsed.page,
            totalPages: Math.max(1, Math.ceil(totalCount / parsed.limit)),
            summary,
            transactions
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve transactions"
        });
    }
};

exports.getTransactionReceipt = async (req, res) => {
    try {
        const { id } = req.params;
        const query = mongoose.isValidObjectId(id)
            ? { _id: id }
            : { referenceId: id };

        const transaction = await Transaction.findOne(query)
            .populate({
                path: "account",
                select: "accountNumber accountType currency branchName customer",
                populate: { path: "customer", select: "name email" }
            })
            .populate({
                path: "relatedAccount",
                select: "accountNumber accountType branchName customer",
                populate: { path: "customer", select: "name" }
            })
            .populate("performedBy", "name email role");

        if (!transaction || !transaction.account) {
            return res.status(404).json({
                message: "Transaction not found"
            });
        }

        if (
            req.user.role === "customer" &&
            String(transaction.account.customer?._id) !== String(req.user._id)
        ) {
            return res.status(403).json({
                message: "You do not have permission to view this receipt"
            });
        }

        if (String(req.query.format || "json").toLowerCase() === "txt") {
            const receiptText = formatReceiptText(transaction);
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="receipt-${transaction.referenceId}.txt"`
            );
            return res.status(200).send(receiptText);
        }

        const receipt = {
            receiptNumber: `RCP-${transaction.referenceId}`,
            transactionId: transaction._id,
            referenceId: transaction.referenceId,
            status: "completed",
            type: transaction.type,
            direction: transaction.direction,
            amount: transaction.amount,
            currency: transaction.currency,
            balanceAfter: transaction.balanceAfter,
            description: transaction.description,
            timestamp: transaction.createdAt,
            account: {
                accountNumber: transaction.account.accountNumber,
                accountType: transaction.account.accountType,
                branchName: transaction.account.branchName,
                holderName: transaction.account.customer?.name || "Customer",
                holderEmail: transaction.account.customer?.email || ""
            },
            counterparty: transaction.relatedAccount
                ? {
                    accountNumber: transaction.relatedAccount.accountNumber,
                    accountType: transaction.relatedAccount.accountType,
                    branchName: transaction.relatedAccount.branchName,
                    holderName: transaction.relatedAccount.customer?.name || "Account Holder"
                }
                : null,
            performedBy: {
                name: transaction.performedBy?.name || "System",
                role: transaction.performedBy?.role || "system"
            },
            institution: {
                name: "Northstar Banking",
                generatedAt: new Date().toISOString()
            }
        };

        res.status(200).json({ receipt });
    } catch (error) {
        res.status(500).json({
            message: "Failed to generate transaction receipt"
        });
    }
};

exports.getAccountStatement = async (req, res) => {
    try {
        const result = await findAuthorizedAccount(req.params.id, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        const parsed = await buildTransactionQuery(req.query);
        if (parsed.error) {
            return res.status(400).json({
                message: parsed.error
            });
        }

        const filter = {
            ...parsed.filter,
            account: result.account._id
        };

        const [transactions, summary] = await Promise.all([
            Transaction.find(filter)
                .sort(parsed.sort)
                .limit(1000)
                .populate("account", "accountNumber accountType")
                .populate("relatedAccount", "accountNumber accountType")
                .populate("performedBy", "name email role"),
            computeSummary(filter)
        ]);

        const format = String(req.query.format || "json").toLowerCase();
        if (format === "csv") {
            const csv = buildStatementCsv(transactions);
            const dateTag = new Date().toISOString().slice(0, 10);
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="statement-${result.account.accountNumber}-${dateTag}.csv"`
            );
            return res.status(200).send(csv);
        }

        if (format === "txt") {
            const text = formatStatementText(result.account, summary, transactions);
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="statement-${result.account.accountNumber}.txt"`
            );
            return res.status(200).send(text);
        }

        res.status(200).json({
            statement: {
                generatedAt: new Date().toISOString(),
                period: {
                    startDate: req.query.startDate || null,
                    endDate: req.query.endDate || null
                },
                account: {
                    id: result.account._id,
                    accountNumber: result.account.accountNumber,
                    accountType: result.account.accountType,
                    branchName: result.account.branchName,
                    currency: result.account.currency,
                    status: result.account.status,
                    currentBalance: result.account.balance,
                    holderName: result.account.customer?.name || "Customer",
                    holderEmail: result.account.customer?.email || ""
                },
                summary: {
                    ...summary,
                    transactionCount: transactions.length
                },
                transactions
            }
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to generate account statement"
        });
    }
};

exports.exportTransactionsStatement = async (req, res) => {
    try {
        const parsed = await buildTransactionQuery(req.query);
        if (parsed.error) {
            return res.status(400).json({
                message: parsed.error
            });
        }

        const filter = { ...parsed.filter };
        if (req.user.role === "customer") {
            const customerAccounts = await BankAccount.find({ customer: req.user._id }, "_id");
            const accountIds = customerAccounts.map((acc) => acc._id);

            if (req.query.accountId) {
                const requestedId = String(req.query.accountId);
                if (!accountIds.some((id) => String(id) === requestedId)) {
                    return res.status(403).json({
                        message: "You do not have permission to access this account"
                    });
                }
                filter.account = new mongoose.Types.ObjectId(requestedId);
            } else {
                filter.account = { $in: accountIds };
            }
        } else if (req.query.accountId) {
            if (!mongoose.isValidObjectId(req.query.accountId)) {
                return res.status(400).json({ message: "Invalid accountId filter" });
            }
            filter.account = new mongoose.Types.ObjectId(req.query.accountId);
        }

        const [transactions, summary] = await Promise.all([
            Transaction.find(filter)
                .sort(parsed.sort)
                .limit(1000)
                .populate("account", "accountNumber accountType")
                .populate("relatedAccount", "accountNumber accountType")
                .populate("performedBy", "name email role"),
            computeSummary(filter)
        ]);

        const format = String(req.query.format || "csv").toLowerCase();
        if (format === "csv") {
            const csv = buildStatementCsv(transactions);
            const dateTag = new Date().toISOString().slice(0, 10);
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="transactions-statement-${dateTag}.csv"`
            );
            return res.status(200).send(csv);
        }

        res.status(200).json({
            statement: {
                generatedAt: new Date().toISOString(),
                period: {
                    startDate: req.query.startDate || null,
                    endDate: req.query.endDate || null
                },
                summary: {
                    ...summary,
                    transactionCount: transactions.length
                },
                transactions
            }
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to export transactions statement"
        });
    }
};

exports.monitorTransactions = async (req, res) => {
    try {
        const threshold = Math.max(0, Number(req.query.minAmount || 5000));
        const hours = Math.max(1, Number(req.query.hours || 24));
        const since = new Date(Date.now() - hours * 60 * 60 * 1000);

        const [flaggedTransactions, volumeStats] = await Promise.all([
            Transaction.find({
                amount: { $gte: threshold },
                createdAt: { $gte: since }
            })
                .sort({ amount: -1, createdAt: -1 })
                .limit(50)
                .populate({
                    path: "account",
                    select: "accountNumber accountType customer",
                    populate: { path: "customer", select: "name email" }
                })
                .populate("relatedAccount", "accountNumber"),
            Transaction.aggregate([
                { $match: { createdAt: { $gte: since } } },
                {
                    $group: {
                        _id: "$type",
                        count: { $sum: 1 },
                        totalAmount: { $sum: "$amount" }
                    }
                }
            ])
        ]);

        res.status(200).json({
            threshold,
            windowHours: hours,
            flaggedCount: flaggedTransactions.length,
            flaggedTransactions,
            volumeStats
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to monitor transactions"
        });
    }
};
