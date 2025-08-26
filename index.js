require("dotenv").config();
const express = require("express");
const cors = require("cors");
const os = require('os');

// Import configurations
const { mainAPI } = require('./config/api');

// Import routes
const chatRoutes = require('./routes/chat');

// Initialize Express app
const app = express();

// Middlewares
app.use(cors({
  origin: '*', // Allow all origins for development
  credentials: true
}));
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Function to get local IP address
function getLocalIPAddress() {
  const interfaces = os.networkInterfaces();
  for (const devName in interfaces) {
    const iface = interfaces[devName];
    for (let i = 0; i < iface.length; i++) {
      const alias = iface[i];
      if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal) {
        return alias.address;
      }
    }
  }
  return '0.0.0.0';
}

// Routes
app.use('/chat', chatRoutes);

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ 
    status: "Hoạt động", 
    timestamp: new Date().toISOString(),
    server: "Máy chủ trò chuyện Eksora",
    version: "1.0.0",
    mainAPI: mainAPI.defaults.baseURL,
    openRouterConfigured: !!process.env.OPENROUTER_API_KEY ? 'Đã cấu hình' : 'Chưa cấu hình',
    serverIP: getLocalIPAddress(),
    port: PORT
  });
});

// Test API connection endpoint
app.get("/test-api", async (req, res) => {
  try {
    console.log("🧪 Testing API connection...");
    
    const response = await mainAPI.get('/api/categories');
    
    res.json({
      status: "✅ API Connection OK",
      endpoint: mainAPI.defaults.baseURL,
      categoriesCount: response.data?.length || 0,
      sample: response.data?.slice(0, 3) || [],
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("❌ API Connection failed:", error.message);
    
    res.status(500).json({
      status: "❌ API Connection Failed",
      endpoint: mainAPI.defaults.baseURL,
      error: error.message,
      timestamp: new Date().toISOString(),
      details: error.response ? {
        status: error.response.status,
        statusText: error.response.statusText
      } : null
    });
  }
});

// Test OpenRouter endpoint
app.get("/test-openrouter", async (req, res) => {
  try {
    if (!process.env.OPENROUTER_API_KEY) {
      return res.status(400).json({
        status: "❌ OpenRouter Not Configured",
        message: "OPENROUTER_API_KEY environment variable is not set"
      });
    }

    const { processWithOpenRouter } = require('./services/openRouter');
    
    const testResult = await processWithOpenRouter("xin chào");
    
    res.json({
      status: "✅ OpenRouter Connection OK",
      testMessage: "xin chào",
      aiResponse: testResult,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("❌ OpenRouter test failed:", error.message);
    
    res.status(500).json({
      status: "❌ OpenRouter Connection Failed",
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Endpoint kiểm tra kết nối FE với server chat
app.get("/test-chat-fe", (req, res) => {
  res.json({
    status: "OK",
    message: "FE đã kết nối thành công với server chat!",
    timestamp: new Date().toISOString(),
    clientIP: req.ip || req.connection.remoteAddress,
    serverIP: getLocalIPAddress()
  });
});

// Root endpoint
app.get("/", (req, res) => {
  const serverIP = getLocalIPAddress();
  res.json({
    message: "🤖 API Máy chủ trò chuyện Eksora",
    version: "1.0.0",
    serverInfo: {
      ip: serverIP,
      port: PORT,
      urls: {
        local: `http://localhost:${PORT}`,
        network: `http://${serverIP}:${PORT}`,
        health: `http://${serverIP}:${PORT}/health`,
        chat: `http://${serverIP}:${PORT}/chat`
      }
    },
    endpoints: {
      "POST /chat": "Điểm cuối trò chuyện chính",
      "GET /health": "Kiểm tra sức khỏe",
      "GET /test-api": "Kiểm tra kết nối API", 
      "GET /test-openrouter": "Kiểm tra OpenRouter AI",
      "GET /test-chat-fe": "Kiểm tra kết nối FE",
      "GET /": "Tài liệu này"
    },
    usage: {
      chat: {
        method: "POST",
        url: "/chat",
        body: {
          message: "string (required) - User message",
          userId: "string (optional) - User ID for personalized responses"
        },
        example: {
          message: "tour Đà Lạt",
          userId: "user123"
        }
      }
    },
    configuration: {
      mainAPI: mainAPI.defaults.baseURL,
      openRouterConfigured: !!process.env.OPENROUTER_API_KEY,
      port: PORT
    }
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error("🚫 Unhandled error:", error);
  
  res.status(500).json({
    error: "Internal Server Error",
    message: "Đã có lỗi xảy ra trên server",
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Not Found",
    message: `Endpoint ${req.method} ${req.path} không tồn tại`,
    availableEndpoints: ["/", "/chat", "/health", "/test-api", "/test-openrouter", "/test-chat-fe"]
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  const serverIP = getLocalIPAddress();
  
  console.log("\n" + "=".repeat(60));
  console.log("🤖 MÁY CHỦ TRÒ CHUYỆN EKSORA ĐÃ KHỞI ĐỘNG");
  console.log("=".repeat(60));
  console.log(`🏠 Máy local: http://localhost:${PORT}`);
  console.log(`🌐 Mạng: http://${serverIP}:${PORT}`);
  console.log(`📱 React Native: http://${serverIP}:${PORT}/chat`);
  console.log(`🔗 API Chính: ${mainAPI.defaults.baseURL}`);
  console.log(`🤖 OpenRouter: ${process.env.OPENROUTER_API_KEY ? '✅ Đã cấu hình' : '❌ Chưa cấu hình'}`);
  console.log("=".repeat(60));
  console.log("\n📋 Các điểm cuối có sẵn:");
  console.log("   GET  / (tài liệu)");
  console.log("   POST /chat (trò chuyện chính)");
  console.log("   GET  /health (kiểm tra)");
  console.log("   GET  /test-api");
  console.log("   GET  /test-openrouter");
  console.log("   GET  /test-chat-fe");
  console.log(`\n🚀 Máy chủ đã sẵn sàng nhận yêu cầu tại http://${serverIP}:${PORT}!`);
  console.log("=".repeat(60) + "\n");
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down chat server gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Chat server terminated');
  process.exit(0);
});




