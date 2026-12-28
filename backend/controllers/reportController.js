const Transaction = require("../models/Transaction");
const BankAccount = require("../models/BankAccount");
const Loan = require("../models/Loan");

function escapeCsvCell(value) {
    const str = String(value ?? "");
    const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
    if (/[",\r\n]/.test(safe)) {
        return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
}

function buildDateFilter(startDate, endDate) {
    if (!startDate && !endDate) {
        return { dateFilter: null };
    }

    const range = {};
    if (startDate) {
        const start = new Date(startDate);
        if (Number.isNaN(start.getTime())) {
            return { error: "Invalid startDate" };
        }
        range.$gte = start;
    }

    if (endDate) {
        const end = new Date(endDate);
        if (Number.isNaN(end.getTime())) {
            return { error: "Invalid endDate" };
        }
        end.setHours(23, 59, 59, 999);
        range.$lte = end;
    }

    return { dateFilter: range };
}

exports.getTransactionReport = async (req, res) => {
    try {
        const parsed = buildDateFilter(req.query.startDate, req.query.endDate);
        if (parsed.error) {
            return res.status(400).json({ message: parsed.error });
        }

        const match = {};
        if (parsed.dateFilter) {
            match.createdAt = parsed.dateFilter;
        }
        if (req.query.currency) {
            match.currency = String(req.query.currency).toUpperCase().trim();
        }

        const [byType, dailyBreakdown] = await Promise.all([
            Transaction.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: { type: "$type", direction: "$direction" },
                        count: { $sum: 1 },
                        totalAmount: { $sum: "$amount" },
                        averageAmount: { $avg: "$amount" }
                    }
                },
                { $sort: { "_id.type": 1 } }
            ]),
            Transaction.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: {
                            day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                            type: "$type"
                        },
                        count: { $sum: 1 },
                        totalAmount: { $sum: "$amount" }
                    }
                },
                { $sort: { "_id.day": -1 } },
                { $limit: 30 }
            ])
        ]);

        const summary = {
            deposits: { count: 0, totalAmount: 0 },
            withdrawals: { count: 0, totalAmount: 0 },
            transfers: { count: 0, totalAmount: 0 }
        };

        for (const row of byType) {
            if (row._id.type === "deposit") {
                summary.deposits.count += row.count;
                summary.deposits.totalAmount = Math.round((summary.deposits.totalAmount + row.totalAmount) * 100) / 100;
            } else if (row._id.type === "withdrawal") {
                summary.withdrawals.count += row.count;
                summary.withdrawals.totalAmount = Math.round((summary.withdrawals.totalAmount + row.totalAmount) * 100) / 100;
            } else if (row._id.type === "transfer" && row._id.direction === "debit") {
                summary.transfers.count += row.count;
                summary.transfers.totalAmount = Math.round((summary.transfers.totalAmount + row.totalAmount) * 100) / 100;
            }
        }

        res.status(200).json({
            summary,
            breakdownByTypeAndDirection: byType,
            dailyBreakdown
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to generate transaction report"
        });
    }
};

exports.getAccountActivityReport = async (req, res) => {
    try {
        const [byStatus, byType, topActiveAccounts] = await Promise.all([
            BankAccount.aggregate([
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 },
                        totalBalance: { $sum: "$balance" }
                    }
                }
            ]),
            BankAccount.aggregate([
                {
                    $group: {
                        _id: "$accountType",
                        count: { $sum: 1 },
                        totalBalance: { $sum: "$balance" }
                    }
                }
            ]),
            Transaction.aggregate([
                {
                    $group: {
                        _id: "$account",
                        transactionCount: { $sum: 1 },
                        totalVolume: { $sum: "$amount" },
                        lastActivityAt: { $max: "$createdAt" }
                    }
                },
                { $sort: { transactionCount: -1 } },
                { $limit: 10 },
                {
                    $lookup: {
                        from: "bankaccounts",
                        localField: "_id",
                        foreignField: "_id",
                        as: "account"
                    }
                },
                { $unwind: "$account" },
                {
                    $project: {
                        _id: 0,
                        accountId: "$account._id",
                        accountNumber: "$account.accountNumber",
                        accountType: "$account.accountType",
                        status: "$account.status",
                        balance: "$account.balance",
                        currency: "$account.currency",
                        transactionCount: 1,
                        totalVolume: 1,
                        lastActivityAt: 1
                    }
                }
            ])
        ]);

        res.status(200).json({
            accountsByStatus: byStatus,
            accountsByType: byType,
            topActiveAccounts
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to generate account activity report"
        });
    }
};

exports.getLoanReport = async (req, res) => {
    try {
        const [byStatus, byType] = await Promise.all([
            Loan.aggregate([
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 },
                        totalPrincipal: { $sum: "$principalAmount" },
                        totalRemaining: { $sum: "$remainingBalance" }
                    }
                }
            ]),
            Loan.aggregate([
                {
                    $group: {
                        _id: "$loanType",
                        count: { $sum: 1 },
                        totalPrincipal: { $sum: "$principalAmount" }
                    }
                }
            ])
        ]);

        res.status(200).json({
            loansByStatus: byStatus,
            loansByType: byType
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to generate loan report"
        });
    }
};

exports.exportReportCsv = async (req, res) => {
    try {
        const reportType = String(req.query.reportType || "transactions").toLowerCase();

        if (reportType === "accounts") {
            const accounts = await BankAccount.find()
                .sort({ createdAt: -1 })
                .populate("customer", "name email")
                .lean();

            const headers = [
                "Account Number",
                "Customer",
                "Email",
                "Type",
                "Status",
                "Balance",
                "Currency",
                "Daily Limit",
                "Transfer Limit"
            ];
            const rows = accounts.map((acc) => [
                acc.accountNumber,
                acc.customer?.name || "",
                acc.customer?.email || "",
                acc.accountType,
                acc.status,
                Number(acc.balance).toFixed(2),
                acc.currency,
                acc.dailyTransactionLimit ?? 10000,
                acc.dailyTransferLimit ?? 5000
            ]);

            const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", 'attachment; filename="accounts-report.csv"');
            return res.status(200).send(csv);
        }

        const transactions = await Transaction.find()
            .sort({ createdAt: -1 })
            .limit(500)
            .populate("account", "accountNumber")
            .lean();

        const headers = [
            "Date",
            "Reference ID",
            "Account Number",
            "Type",
            "Direction",
            "Amount",
            "Currency",
            "Balance After",
            "Description"
        ];
        const rows = transactions.map((tx) => [
            new Date(tx.createdAt).toISOString(),
            tx.referenceId,
            tx.account?.accountNumber || "",
            tx.type,
            tx.direction,
            Number(tx.amount).toFixed(2),
            tx.currency,
            Number(tx.balanceAfter).toFixed(2),
            tx.description || ""
        ]);

        const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", 'attachment; filename="transactions-report.csv"');
        return res.status(200).send(csv);
    } catch (error) {
        res.status(500).json({
            message: "Failed to export report"
        });
    }
};
