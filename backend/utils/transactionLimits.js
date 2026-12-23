const Transaction = require("../models/Transaction");

async function checkDailyLimits(account, amount, txType) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const todaySummary = await Transaction.aggregate([
        {
            $match: {
                account: account._id,
                direction: "debit",
                createdAt: { $gte: startOfDay }
            }
        },
        {
            $group: {
                _id: "$type",
                total: { $sum: "$amount" }
            }
        }
    ]);

    let totalDebitToday = 0;
    let transferDebitToday = 0;

    for (const item of todaySummary) {
        totalDebitToday += item.total;
        if (item._id === "transfer") {
            transferDebitToday += item.total;
        }
    }

    const dailyLimit = account.dailyTransactionLimit ?? 10000;
    if (dailyLimit > 0 && totalDebitToday + amount > dailyLimit) {
        const remaining = Math.max(0, Math.round((dailyLimit - totalDebitToday) * 100) / 100);
        return {
            allowed: false,
            message: `Daily transaction limit (${dailyLimit}) exceeded. Remaining limit today: ${remaining}`
        };
    }

    if (txType === "transfer") {
        const transferLimit = account.dailyTransferLimit ?? 5000;
        if (transferLimit > 0 && transferDebitToday + amount > transferLimit) {
            const remaining = Math.max(0, Math.round((transferLimit - transferDebitToday) * 100) / 100);
            return {
                allowed: false,
                message: `Daily transfer limit (${transferLimit}) exceeded. Remaining transfer limit today: ${remaining}`
            };
        }
    }

    return { allowed: true };
}

module.exports = { checkDailyLimits };
