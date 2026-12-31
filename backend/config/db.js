const dns = require("dns");
const mongoose = require("mongoose");

async function connectWithFallback(uri) {
    try {
        await mongoose.connect(uri);
    } catch (error) {
        if (!String(error.message || "").includes("querySrv")) {
            throw error;
        }
        dns.setServers(["8.8.8.8", "1.1.1.1"]);
        await mongoose.connect(uri);
    }
}

const connectDB = async () => {
    try {
        await connectWithFallback(process.env.MONGO_URI);
        console.log("MongoDB Connected Successfully");
    } catch (error) {
        console.log("Database Connection Failed:", error.message);
        process.exit(1);
    }
};

connectDB.connectWithFallback = connectWithFallback;
module.exports = connectDB;