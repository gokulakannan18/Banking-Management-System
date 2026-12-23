function escapeCsvCell(value) {
    const str = String(value ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function formatReceiptText(tx) {
    const lines = [
        "NORTHSTAR BANKING - TRANSACTION RECEIPT",
        "==========================================",
        `Reference ID   : ${tx.referenceId}`,
        `Date           : ${new Date(tx.createdAt).toISOString()}`,
        `Type           : ${tx.type.toUpperCase()} (${tx.direction.toUpperCase()})`,
        `Account        : ${tx.account?.accountNumber || tx.account}`,
        tx.relatedAccount ? `Related Acct   : ${tx.relatedAccount.accountNumber || tx.relatedAccount}` : null,
        `Amount         : ${tx.currency} ${Number(tx.amount).toFixed(2)}`,
        `Balance After  : ${tx.currency} ${Number(tx.balanceAfter).toFixed(2)}`,
        `Description    : ${tx.description || "-"}`,
        "=========================================="
    ].filter(Boolean);

    return lines.join("\n");
}

function formatStatementCsv(account, summary, transactions) {
    const header = [
        "Date",
        "Reference ID",
        "Type",
        "Direction",
        "Amount",
        "Currency",
        "Balance After",
        "Related Account",
        "Description"
    ].join(",");

    const rows = transactions.map((tx) => [
        escapeCsvCell(new Date(tx.createdAt).toISOString()),
        escapeCsvCell(tx.referenceId),
        escapeCsvCell(tx.type),
        escapeCsvCell(tx.direction),
        escapeCsvCell(Number(tx.amount).toFixed(2)),
        escapeCsvCell(tx.currency),
        escapeCsvCell(Number(tx.balanceAfter).toFixed(2)),
        escapeCsvCell(tx.relatedAccount?.accountNumber || ""),
        escapeCsvCell(tx.description || "")
    ].join(","));

    const footer = [
        "",
        `Account,${escapeCsvCell(account.accountNumber)}`,
        `Account Type,${escapeCsvCell(account.accountType)}`,
        `Total Credits,${escapeCsvCell(summary.totalCredits.toFixed(2))}`,
        `Total Debits,${escapeCsvCell(summary.totalDebits.toFixed(2))}`,
        `Current Balance,${escapeCsvCell(Number(account.balance).toFixed(2))}`
    ];

    return [header, ...rows, ...footer].join("\n");
}

function formatStatementText(account, summary, transactions) {
    const lines = [
        "NORTHSTAR BANKING - ACCOUNT STATEMENT",
        "============================================================",
        `Account Number : ${account.accountNumber}`,
        `Account Type   : ${account.accountType}`,
        `Status         : ${account.status}`,
        `Current Balance: ${account.currency} ${Number(account.balance).toFixed(2)}`,
        `Total Credits  : ${account.currency} ${summary.totalCredits.toFixed(2)}`,
        `Total Debits   : ${account.currency} ${summary.totalDebits.toFixed(2)}`,
        "------------------------------------------------------------",
        "DATE | REFERENCE | TYPE | DIRECTION | AMOUNT | BALANCE AFTER"
    ];

    for (const tx of transactions) {
        lines.push(
            `${new Date(tx.createdAt).toISOString()} | ${tx.referenceId} | ${tx.type} | ${tx.direction} | ${tx.currency} ${Number(tx.amount).toFixed(2)} | ${tx.currency} ${Number(tx.balanceAfter).toFixed(2)}`
        );
    }

    lines.push("============================================================");
    return lines.join("\n");
}

function generateCode(prefix) {
    const randomPart = Math.floor(10000000 + Math.random() * 90000000);
    return `${prefix}${randomPart}`;
}

module.exports = {
    formatReceiptText,
    formatStatementCsv,
    formatStatementText,
    generateCode
};
