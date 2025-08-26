const axios = require("axios");

// Cấu hình axios cho API server chính
const mainAPI = axios.create({
  timeout: 15000,
  baseURL: 'http://160.250.246.76:3000',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  }
});

// Improved logging interceptors
mainAPI.interceptors.request.use(
  (config) => {
    console.log(`🌐 Gửi yêu cầu API: ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
    if (config.data) {
      console.log('Dữ liệu gửi đi:', JSON.stringify(config.data));
    }
    return config;
  },
  (error) => {
    console.error('🚫 Lỗi gửi yêu cầu:', error.message);
    return Promise.reject(error);
  }
);

// Interceptor để log responses
mainAPI.interceptors.response.use(
  (response) => {
    const dataLength = Array.isArray(response.data) ? response.data.length : 'N/A';
    console.log(`✅ Phản hồi API: ${response.status} - ${dataLength} kết quả`);
    return response;
  },
  (error) => {
    console.error(`❌ Lỗi API: ${error.response?.status || 'Mạng'} - ${error.message}`);
    return Promise.reject(error);
  }
);

module.exports = { mainAPI };