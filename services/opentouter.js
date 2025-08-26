// Updated opentouter.js - Tích hợp logic tìm kiếm chính xác

require("dotenv").config();

const fetch = (...args) =>
  import("node-fetch").then(({ default: fetch }) => fetch(...args));

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

/**
 * Enhanced unified analysis với validation tốt hơn
 */
async function unifiedAnalysis(userMessage) {
  try {
    const prompt = `
Bạn là AI chuyên phân tích yêu cầu du lịch Việt Nam với độ chính xác cao.

Tin nhắn: "${userMessage}"

NHIỆM VỤ: Phân tích chính xác intent và thông tin từ tin nhắn

KIẾN THỨC ĐỊA LÝ:
- Đèo Hải Vân: Đà Nẵng
- Tà Cú, Mũi Né: Bình Thuận  
- Địa đạo Củ Chi, Cần Giờ: Hồ Chí Minh
- Hạ Long: Quảng Ninh
- Hội An: Quảng Nam
- Sapa: Lào Cai
- Ba Vì: Hà Nội

QUY TẮC PHÂN TÍCH GIÁ:
- "500k" = 500,000 VNĐ
- "1tr", "1 triệu" = 1,000,000 VNĐ
- "2tr5" = 2,500,000 VNĐ
- "từ X đến Y" = khoảng giá min-max
- "khoảng X" = giá X ± 10%
- "tầm X" = giá X ± 15%

QUY TẮC PHÂN TÍCH RATING:
- "X sao" = rating chính xác X
- "từ X đến Y sao" = rating range
- "trên X sao" = >= X
- "dưới X sao" = <= X

PHÂN LOẠI INTENT:
- search_tours: Tìm tour theo địa điểm
- price_inquiry: Hỏi về giá tour cụ thể
- rating_inquiry: Hỏi về tour theo rating
- general_chat: Chat thông thường
- booking_help: Hỏi cách đặt tour

Trả về JSON chính xác:
{
  "intent": "search_tours|price_inquiry|rating_inquiry|general_chat|booking_help",
  "location": "địa danh cụ thể (nếu có)",
  "province": "tỉnh/thành phố chứa địa danh",
  "hasPriceRequest": true/false,
  "priceRange": {
    "min": số tiền tối thiểu (VNĐ),
    "max": số tiền tối đa (VNĐ), 0 nếu không có max
  },
  "hasRatingRequest": true/false,
  "ratingRange": {
    "min": rating tối thiểu,
    "max": rating tối đa
  },
  "tourType": "day_tour|multi_day|adventure|cultural|nature",
  "keywords": ["từ khóa quan trọng"],
  "confidence": 0.0-1.0,
  "reasoning": "giải thích ngắn gọn"
}

QUAN TRỌNG: 
- Chỉ set hasPriceRequest = true khi có yêu cầu rõ ràng về giá
- Chỉ set hasRatingRequest = true khi có yêu cầu rõ ràng về rating
- Location và province phải chính xác, không đoán mò
- Confidence thấp nếu không chắc chắn

Chỉ trả JSON, không text thêm.`;

    const response = await askGemini(prompt);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      
      // Validate và clean up result
      const cleanResult = {
        intent: result.intent || 'general_chat',
        location: result.location || '',
        province: result.province || '',
        hasPriceRequest: Boolean(result.hasPriceRequest),
        priceRange: {
          min: parseInt(result.priceRange?.min || 0),
          max: parseInt(result.priceRange?.max || 0)
        },
        hasRatingRequest: Boolean(result.hasRatingRequest),
        ratingRange: {
          min: parseFloat(result.ratingRange?.min || 0),
          max: parseFloat(result.ratingRange?.max || 0)
        },
        tourType: result.tourType || '',
        keywords: Array.isArray(result.keywords) ? result.keywords : [],
        confidence: Math.min(Math.max(parseFloat(result.confidence || 0), 0), 1),
        reasoning: result.reasoning || ''
      };
      
      console.log("✅ Enhanced unified analysis result:", cleanResult);
      return cleanResult;
    }

    return createFallbackAnalysis(userMessage);
    
  } catch (error) {
    console.error("Error in unifiedAnalysis:", error.message);
    return createFallbackAnalysis(userMessage);
  }
}

/**
 * Tạo fallback analysis khi Gemini fail
 */
function createFallbackAnalysis(userMessage) {
  const analysis = {
    intent: 'general_chat',
    location: '',
    province: '',
    hasPriceRequest: false,
    priceRange: { min: 0, max: 0 },
    hasRatingRequest: false,
    ratingRange: { min: 0, max: 0 },
    tourType: '',
    keywords: [],
    confidence: 0.3,
    reasoning: 'fallback analysis'
  };

  const lowerMessage = userMessage.toLowerCase();

  // Detect price requests
  const pricePatterns = [
    /(\d+(?:\.\d+)?)\s*(?:tr|triệu|k|nghìn)/g,
    /từ\s*(\d+(?:\.\d+)?)\s*(?:tr|k)\s*đến\s*(\d+(?:\.\d+)?)\s*(?:tr|k)/g
  ];

  for (const pattern of pricePatterns) {
    if (pattern.test(lowerMessage)) {
      analysis.hasPriceRequest = true;
      analysis.intent = 'price_inquiry';
      break;
    }
  }

  // Detect rating requests
  if (lowerMessage.includes('sao')) {
    const ratingMatch = lowerMessage.match(/(\d+(?:\.\d+)?)\s*sao/);
    if (ratingMatch) {
      analysis.hasRatingRequest = true;
      analysis.intent = 'rating_inquiry';
      analysis.ratingRange.min = parseFloat(ratingMatch[1]);
      analysis.ratingRange.max = parseFloat(ratingMatch[1]);
    }
  }

  // Detect common locations
  const commonLocations = [
    'hà nội', 'hồ chí minh', 'đà nẵng', 'nha trang', 'đà lạt',
    'hạ long', 'sapa', 'phú quốc', 'mũi né', 'hội an'
  ];

  for (const loc of commonLocations) {
    if (lowerMessage.includes(loc)) {
      analysis.location = loc;
      analysis.province = loc;
      analysis.intent = 'search_tours';
      analysis.confidence = 0.7;
      break;
    }
  }

  return analysis;
}

/**
 * Price analysis với regex patterns cải thiện
 */
async function smartPriceAnalysis(userMessage) {
  try {
    const prompt = `
Phân tích chính xác thông tin giá từ tin nhắn:
"${userMessage}"

QUY TẮC CHUYỂN ĐỔI CHẶT CHẼ:
- "500k" = 500,000 VNĐ
- "1tr" = 1,000,000 VNĐ  
- "2tr5" = 2,500,000 VNĐ
- "1.5tr" = 1,500,000 VNĐ
- "từ 1tr đến 3tr" = min: 1,000,000, max: 3,000,000
- "khoảng 2tr" = min: 1,800,000, max: 2,200,000 (±10%)
- "tầm 500k" = min: 425,000, max: 575,000 (±15%)

Trả về JSON:
{
  "hasPriceRequest": true/false,
  "priceType": "exact|range|approximate",
  "minPrice": số VNĐ,
  "maxPrice": số VNĐ (0 nếu không có),
  "originalText": "text giá gốc",
  "confidence": 0.0-1.0
}

Chỉ trả JSON.`;

    const response = await askGemini(prompt);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      return {
        hasPriceRequest: Boolean(result.hasPriceRequest),
        priceType: result.priceType || 'exact',
        minPrice: parseInt(result.minPrice || 0),
        maxPrice: parseInt(result.maxPrice || 0),
        originalText: result.originalText || '',
        confidence: Math.min(Math.max(parseFloat(result.confidence || 0), 0), 1)
      };
    }
    
    return { hasPriceRequest: false };
    
  } catch (error) {
    console.error("Error in smartPriceAnalysis:", error.message);
    return { hasPriceRequest: false };
  }
}

/**
 * Location analysis với độ chính xác cao
 */
async function enhancedLocationAnalysis(userMessage) {
  try {
    const prompt = `
Phân tích địa lý chính xác cho du lịch Việt Nam:

Tin nhắn: "${userMessage}"

BẢNG ÁNH XẠ ĐỊA LÝ CHÍNH XÁC:
- "Đèo Hải Vân" → Đà Nẵng
- "Tà Cú" → Bình Thuận
- "Địa đạo Củ Chi" → Hồ Chí Minh
- "Cần Giờ" → Hồ Chí Minh
- "Hạ Long" → Quảng Ninh
- "Hội An" → Quảng Nam
- "Mũi Né" → Bình Thuận
- "Sapa" → Lào Cai
- "Phong Nha" → Quảng Bình

Trả về JSON:
{
  "hasLocation": true/false,
  "specificLocation": "địa danh cụ thể",
  "province": "tỉnh/thành phố",
  "locationConfidence": 0.0-1.0,
  "tourType": "nature|cultural|adventure|beach|mountain",
  "reasoning": "lý do phân tích"
}

Chỉ trả JSON.`;

    const response = await askGemini(prompt);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    return { hasLocation: false };
    
  } catch (error) {
    console.error("Error in enhancedLocationAnalysis:", error.message);
    return { hasLocation: false };
  }
}

/**
 * Gọi Gemini API với retry logic
 */
async function askGemini(prompt, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            maxOutputTokens: 1500,
            temperature: 0.1, // Giảm temperature để có kết quả ổn định hơn
            topP: 0.8,
            topK: 10
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Gemini API returned ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const result = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!result) {
        throw new Error("Empty response from Gemini");
      }

      return result;
      
    } catch (error) {
      console.error(`Gemini API error (attempt ${i + 1}):`, error.message);
      
      if (i === retries) {
        return "Xin lỗi, hiện tại tôi không thể phân tích. Vui lòng thử lại sau.";
      }
      
      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
    }
  }
}

/**
 * Process message với enhanced analysis và validation
 */
async function processWithGemini(userMessage) {
  try {
    console.log(`🤖 Processing message: "${userMessage}"`);
    
    // Sử dụng unified analysis với validation
    const result = await unifiedAnalysis(userMessage);
    
    if (result && result.confidence > 0.5) {
      console.log(`✅ High confidence analysis (${result.confidence}):`, result);
      return result;
    }

    // Nếu confidence thấp, thử phân tích riêng lẻ
    if (result && result.confidence <= 0.5) {
      console.log(`⚠️ Low confidence, trying detailed analysis...`);
      
      // Thử price analysis riêng
      if (!result.hasPriceRequest) {
        const priceAnalysis = await smartPriceAnalysis(userMessage);
        if (priceAnalysis.hasPriceRequest) {
          result.hasPriceRequest = true;
          result.priceRange.min = priceAnalysis.minPrice;
          result.priceRange.max = priceAnalysis.maxPrice;
          result.intent = 'price_inquiry';
          result.confidence = Math.max(result.confidence, priceAnalysis.confidence);
        }
      }
      
      // Thử location analysis riêng
      if (!result.location) {
        const locationAnalysis = await enhancedLocationAnalysis(userMessage);
        if (locationAnalysis.hasLocation) {
          result.location = locationAnalysis.specificLocation;
          result.province = locationAnalysis.province;
          result.intent = result.intent === 'general_chat' ? 'search_tours' : result.intent;
          result.confidence = Math.max(result.confidence, locationAnalysis.locationConfidence);
        }
      }
    }

    return result || createFallbackAnalysis(userMessage);
    
  } catch (error) {
    console.error("Error in processWithGemini:", error.message);
    return createFallbackAnalysis(userMessage);
  }
}

/**
 * Kiểm tra API key đã cấu hình chưa
 */
function isGeminiConfigured() {
  return !!GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here';
}

/**
 * Health check cho Gemini service
 */
async function checkGeminiHealth() {
  if (!isGeminiConfigured()) {
    return { status: 'error', message: 'API key not configured' };
  }
  
  try {
    const response = await askGemini('Test message', 0);
    return { 
      status: 'ok', 
      message: 'Gemini is working',
      model: GEMINI_MODEL 
    };
  } catch (error) {
    return { 
      status: 'error', 
      message: error.message 
    };
  }
}

module.exports = {
  askGemini,
  processWithGemini,
  unifiedAnalysis,
  enhancedLocationAnalysis,
  smartPriceAnalysis, 
  isGeminiConfigured,
  checkGeminiHealth,
  createFallbackAnalysis
};