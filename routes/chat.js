// Improved chat.js - Logic trước, AI sau, message chính xác hơn - FIXED VERSION

const express = require('express');
const router = express.Router();

const { unifiedAnalysis, isGeminiConfigured } = require('../services/opentouter');
const { 
  getToursByCategoryId, getAllTours, getCategories, searchToursByPrice,
  searchToursFlexible, getTopToursByField, searchTours
} = require('../services/tourService');

const { findCategoryByName } = require('../utils/locationMatcher');
const { formatTourInfo } = require('../utils/formatter');

/**
 * Logic-first search - Ưu tiên logic truyền thống trước khi dùng AI
 */
async function logicFirstSearch(userMessage) {
  try {
    console.log(`🔧 Logic-first search: "${userMessage}"`);
    
    const trimmedMessage = userMessage.trim().toLowerCase();
    const normalizedMsg = normalizeVietnamese(trimmedMessage);
    
    // 1. Kiểm tra price pattern trước (không cần AI)
    const priceResult = detectPriceRequest(normalizedMsg);
    if (priceResult.hasPriceRequest) {
      console.log(`💰 Detected price request:`, priceResult);
      
      const tours = await searchToursByPriceStrict(
        priceResult.minPrice,
        priceResult.maxPrice,
        priceResult.location || '', // Sử dụng location từ price request
        20
      );
      
      if (tours.length > 0) {
        const locationText = priceResult.location ? ` tại ${priceResult.location}` : '';
        let priceText = '';
        
        if (priceResult.type === 'specific_exact') {
          priceText = `đúng ${formatPrice(priceResult.minPrice)}`;
        } else if (priceResult.type === 'range') {
          priceText = `${formatPrice(priceResult.minPrice)} - ${formatPrice(priceResult.maxPrice)}`;
        } else {
          priceText = `${formatPrice(priceResult.minPrice)} trở lên`;
        }
        
        return {
          tours: tours,
          searchType: 'price_logic',
          message: `Tìm thấy ${tours.length} vé tham quan${locationText} trong khoảng giá ${priceText}`,
          success: true
        };
      } else {
        const locationText = priceResult.location ? ` tại ${priceResult.location}` : '';
        let priceText = '';
        
        if (priceResult.type === 'specific_exact') {
          priceText = `đúng ${formatPrice(priceResult.minPrice)}`;
        } else if (priceResult.type === 'range') {
          priceText = `${formatPrice(priceResult.minPrice)} - ${formatPrice(priceResult.maxPrice)}`;
        } else {
          priceText = `${formatPrice(priceResult.minPrice)} trở lên`;
        }
        
        return {
          tours: [],
          searchType: 'price_not_found',
          message: `Không tìm thấy vé tham quan${locationText} trong khoảng giá ${priceText}.`,
          success: true
        };
      }
    }
    
    // 2. Kiểm tra rating pattern - THÊM CÁC KHOẢNG RATING MỚI
    const ratingResult = detectRatingRequest(normalizedMsg);
    if (ratingResult.hasRatingRequest) {
      console.log(`⭐ Detected rating request:`, ratingResult);
      
      const tours = await searchToursByRatingStrict(
        ratingResult.minRating,
        ratingResult.maxRating,
        20
      );
      
      if (tours.length > 0) {
        let ratingText = '';
        if (ratingResult.type === 'range') {
          ratingText = `từ ${ratingResult.minRating} đến ${ratingResult.maxRating} sao`;
        } else if (ratingResult.type === 'specific') {
          ratingText = `${ratingResult.minRating} sao`;
        } else {
          ratingText = `từ ${ratingResult.minRating} sao trở lên`;
        }
        
        return {
          tours: tours,
          searchType: 'rating_logic',
          message: `Tìm thấy ${tours.length} vé tham quan có đánh giá ${ratingText}`,
          success: true
        };
      } else {
        let ratingText = '';
        if (ratingResult.type === 'range') {
          ratingText = `từ ${ratingResult.minRating} đến ${ratingResult.maxRating} sao`;
        } else if (ratingResult.type === 'specific') {
          ratingText = `${ratingResult.minRating} sao`;
        } else {
          ratingText = `từ ${ratingResult.minRating} sao trở lên`;
        }
        
        return {
          tours: [],
          searchType: 'rating_not_found',
          message: `Không có vé tham quan nào có đánh giá ${ratingText}.`,
          success: true
        };
      }
    }
    
    // 3. Kiểm tra location pattern (category matching)
    const category = findCategoryByName(trimmedMessage);
    if (category) {
      console.log(`🌍 Found category match: ${category.name}`);
      
      const categoryTours = await getToursByCategoryId(category._id, category.name);
      if (categoryTours.length > 0) {
        return {
          tours: categoryTours.slice(0, 15),
          searchType: 'category_logic',
          category: { id: category._id, name: category.name, image: category.image },
          message: `Tìm thấy ${categoryTours.length} vé tham quan tại ${category.name}${categoryTours.length > 15 ? ' (hiển thị 15 kết quả đầu)' : ''}`,
          success: true
        };
      }
    }
    
    // 4. Tìm kiếm theo tên tour/keyword
    const keywordTours = await searchTours(trimmedMessage, 15);
    if (keywordTours.length > 0) {
      console.log(`🔍 Found keyword tours: ${keywordTours.length}`);
      return {
        tours: keywordTours,
        searchType: 'keyword_logic', 
        message: `Tìm thấy ${keywordTours.length} vé tham quan liên quan đến "${trimmedMessage}"`,
        success: true
      };
    }
    
    // 5. Logic không tìm thấy gì
    return {
      tours: [],
      searchType: 'logic_no_result',
      message: '',
      success: false
    };
    
  } catch (error) {
    console.error('Error in logicFirstSearch:', error.message);
    return { success: false, tours: [] };
  }
}

/**
 * AI-enhanced search - Chỉ gọi khi logic search thất bại
 */
async function aiEnhancedSearch(userMessage) {
  try {
    console.log(`🤖 AI-enhanced search (fallback): "${userMessage}"`);
    
    const analysis = await unifiedAnalysis(userMessage);
    
    if (!analysis || analysis.confidence < 0.3) {
      return null;
    }
    
    console.log(`🎯 AI analysis:`, analysis);
    
    // === AI PRIORITY 1: Tìm kiếm theo địa điểm cụ thể với province mapping ===
    if (analysis.location && analysis.province && analysis.location !== analysis.province) {
      console.log(`🗺️ AI specific location search: ${analysis.location} in ${analysis.province}`);
      
      // Tìm category của province
      const category = findCategoryByName(analysis.province);
      if (category) {
        const categoryTours = await getToursByCategoryId(category._id, category.name);
        
        // Tìm tour cụ thể chứa địa danh
        const specificTours = categoryTours.filter(tour => {
          const tourName = normalizeVietnamese(tour.name || '').toLowerCase();
          const tourDescription = normalizeVietnamese(tour.description || '').toLowerCase();
          const locationKeyword = normalizeVietnamese(analysis.location).toLowerCase();
          
          return tourName.includes(locationKeyword) || 
                 tourDescription.includes(locationKeyword);
        });
        
        if (specificTours.length > 0) {
          return {
            tours: specificTours,
            searchType: 'ai_location_specific',
            analysis: analysis,
            category: { id: category._id, name: category.name, image: category.image },
            message: `Tìm thấy ${specificTours.length} vé tham quan ${analysis.location} tại ${analysis.province}`
          };
        } else if (categoryTours.length > 0) {
          // **CHỈ KHI NÀY MỚI HIỂN THỊ MESSAGE ĐẶC BIỆT**
          return {
            tours: categoryTours.slice(0, 10),
            searchType: 'ai_location_fallback_to_province',
            analysis: analysis,
            category: { id: category._id, name: category.name, image: category.image },
            message: `Không tìm thấy vé tham quan ${analysis.location} cụ thể. Có ${Math.min(categoryTours.length, 10)} vé tham quan tại ${analysis.province} mà bạn có thể tham khảo`
          };
        }
      }
    }
    
    // === AI PRIORITY 2: Tìm kiếm theo giá với AI analysis ===
    if (analysis.hasPriceRequest && analysis.priceRange.min > 0) {
      console.log(`💰 AI price search: ${analysis.priceRange.min} - ${analysis.priceRange.max}`);
      
      const priceTours = await searchToursByPriceStrict(
        analysis.priceRange.min,
        analysis.priceRange.max > 0 ? analysis.priceRange.max : null,
        analysis.province || '',
        20
      );
      
      if (priceTours.length > 0) {
        let priceText = '';
        if (analysis.priceRange.max > 0) {
          priceText = `${formatPrice(analysis.priceRange.min)} - ${formatPrice(analysis.priceRange.max)}`;
        } else {
          priceText = `${formatPrice(analysis.priceRange.min)} trở lên`;
        }
        
        return {
          tours: priceTours,
          searchType: 'ai_price_based',
          analysis: analysis,
          message: `Tìm thấy ${priceTours.length} vé tham quan ${analysis.province ? `tại ${analysis.province} ` : ''}trong khoảng giá ${priceText}`
        };
      } else {
        let priceText = '';
        if (analysis.priceRange.max > 0) {
          priceText = `${formatPrice(analysis.priceRange.min)} - ${formatPrice(analysis.priceRange.max)}`;
        } else {
          priceText = `${formatPrice(analysis.priceRange.min)} trở lên`;
        }
        
        return {
          tours: [],
          searchType: 'ai_price_not_found',
          analysis: analysis,
          message: `Không tìm thấy vé tham quan ${analysis.province ? `tại ${analysis.province} ` : ''}trong khoảng giá ${priceText}.`
        };
      }
    }
    
    // === AI PRIORITY 3: Tìm theo keywords với validation ===
    if (analysis.keywords && analysis.keywords.length > 0) {
      console.log(`🔍 AI keyword search:`, analysis.keywords);
      
      const keywordResults = await searchByKeywordsStrict(analysis.keywords, 15);
      
      if (keywordResults.length > 0) {
        return {
          tours: keywordResults,
          searchType: 'ai_keyword_based',
          analysis: analysis,
          message: `Tìm thấy ${keywordResults.length} vé tham quan liên quan đến: ${analysis.keywords.join(', ')}`
        };
      } else {
        return {
          tours: [],
          searchType: 'ai_keyword_not_found',
          analysis: analysis,
          message: `Không tìm thấy vé tham quan liên quan đến: ${analysis.keywords.join(', ')}.`
        };
      }
    }
    
    return null;
    
  } catch (error) {
    console.error('Error in aiEnhancedSearch:', error.message);
    return null;
  }
}

/**
 * Detect price request từ message (không cần AI) - FIXED VERSION
 */
function detectPriceRequest(normalizedMessage) {
  // Tách location ra khỏi price string để parse chính xác - CẢI THIỆN
  let locationFromPrice = '';
  let cleanMessage = normalizedMessage;
  
  // Extract location từ message price - CHÍNH XÁC HƠN
  const locationPatterns = [
    /(?:ở|o|tại|tai)\s+(ho chi minh|hồ chí minh|hcm|sài gòn|saigon|sg)/g,
    /(?:ở|o|tại|tai)\s+(hà nội|ha noi|hn)/g,
    /(?:ở|o|tại|tai)\s+(đà nẵng|da nang|dn)/g,
    /(?:ở|o|tại|tai)\s+(nha trang)/g,
    /(?:ở|o|tại|tai)\s+(đà lạt|da lat)/g,
    /(?:ở|o|tại|tai)\s+(([^0-9\s]+))/g // Generic location pattern
  ];
  
  for (const pattern of locationPatterns) {
    const matches = [...normalizedMessage.matchAll(pattern)];
    if (matches.length > 0) {
      const match = matches[0];
      if (match[1]) {
        locationFromPrice = match[1].trim();
        // Normalize common location names
        if (locationFromPrice.match(/ho chi minh|hồ chí minh|hcm|sài gòn|saigon|sg/)) {
          locationFromPrice = 'hồ chí minh';
        } else if (locationFromPrice.match(/hà nội|ha noi|hn/)) {
          locationFromPrice = 'hà nội';
        } else if (locationFromPrice.match(/đà nẵng|da nang|dn/)) {
          locationFromPrice = 'đà nẵng';
        }
        cleanMessage = normalizedMessage.replace(match[0], ' '); // Remove location để parse price sạch
        break;
      }
    }
  }
  
  const pricePatterns = [
    // Khoảng giá: "từ 1tr đến 2tr", "1tr-2tr", "1tr đến 2tr"  
    { 
      regex: /(?:từ|tu)\s*(\d+(?:\.\d+)?)\s*(tr|triệu|k|nghìn)\s*(?:đến|den|-)\s*(\d+(?:\.\d+)?)\s*(tr|triệu|k|nghìn)/g,
      type: 'range'
    },
    // Khoảng giá ngắn: "1-2tr", "500k-1tr"
    {
      regex: /(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*(tr|triệu|k|nghìn)/g,
      type: 'range_short'
    },
    // THAY ĐỔI CHÍNH: Giá cụ thể sẽ tìm CHÍNH XÁC giá đó (±5%)
    {
      regex: /(?:đúng|dung)?\s*(\d+(?:\.\d+)?)\s*(tr|triệu)\b(?!\s*-|\s*đến|\s*den)/g,
      type: 'specific_exact_tr',
      multiplier: 1000000
    },
    {
      regex: /(?:đúng|dung)?\s*(\d+(?:\.\d+)?)\s*(k|nghìn)\b(?!\s*-|\s*đến|\s*den)/g,
      type: 'specific_exact_k', 
      multiplier: 1000
    },
    // "khoảng 1tr", "tầm 500k"
    {
      regex: /(?:khoảng|khoang|tầm|tam)\s*(\d+(?:\.\d+)?)\s*(tr|triệu|k|nghìn)/g,
      type: 'approximate'
    }
  ];
  
  for (const pattern of pricePatterns) {
    const matches = [...cleanMessage.matchAll(pattern.regex)];
    if (matches.length > 0) {
      const match = matches[0];
      
      if (pattern.type === 'range') {
        // "từ 1tr đến 2tr"
        const multiplier1 = (match[2] === 'tr' || match[2] === 'triệu') ? 1000000 : 1000;
        const multiplier2 = (match[4] === 'tr' || match[4] === 'triệu') ? 1000000 : 1000;
        const min = parseFloat(match[1]) * multiplier1;
      const max = parseFloat(match[3]) * multiplier2 + (multiplier2 * 0.9);
        return {
          hasPriceRequest: true,
          minPrice: min,
          maxPrice: max,
          type: 'range',
          location: locationFromPrice
        };
      } else if (pattern.type === 'range_short') {
        // "1-2tr", "500k-1tr"  
        const multiplier = (match[3] === 'tr' || match[3] === 'triệu') ? 1000000 : 1000;
        const min = parseFloat(match[1]) * multiplier;
        const max = parseFloat(match[2]) * multiplier + (multiplier * 0.9);
        return {
          hasPriceRequest: true,
          minPrice: min,
          maxPrice: max,
          type: 'range',
          location: locationFromPrice
        };
      } else if (pattern.type === 'specific_exact_tr' || pattern.type === 'specific_exact_k') {
        // THAY ĐỔI: Giá cụ thể tìm CHÍNH XÁC (±5%)
        const basePrice = parseFloat(match[1]) * pattern.multiplier;
       const maxPrice = basePrice + (pattern.multiplier * 0.9);
        return {
          hasPriceRequest: true,
        minPrice: basePrice,
        maxPrice: maxPrice,
          type: 'specific_exact',
          location: locationFromPrice,
          originalPrice: basePrice
        };
      } else if (pattern.type === 'approximate') {
        const multiplier = (match[2] === 'tr' || match[2] === 'triệu') ? 1000000 : 1000;
        const basePrice = parseFloat(match[1]) * multiplier;
        const tolerance = basePrice * 0.2; // ±20%
        return {
          hasPriceRequest: true,
          minPrice: basePrice - tolerance,
          maxPrice: basePrice + tolerance,
          type: 'approximate',
          location: locationFromPrice
        };
      }
    }
  }
  
  return { hasPriceRequest: false };
}

/**
 * Detect rating request từ message - THÊM CÁC KHOẢNG RATING MỚI
 */
function detectRatingRequest(normalizedMessage) {
  const ratingPatterns = [
    // "từ 3 đến 5 sao", "3-5 sao"
    {
      regex: /(?:từ|tu)\s*(\d+(?:\.\d+)?)\s*(?:đến|den|-)\s*(\d+(?:\.\d+)?)\s*sao/g,
      type: 'range'
    },
    // THÊM: Khoảng rating mới 3,6 - 3,8 - 3,9 sao
    {
      regex: /(3[.,][6-9]|3\.[6-9])\s*sao/g,
      type: 'specific_decimal'
    },
    // "3 sao", "4.5 sao" - existing logic
    {
      regex: /(\d+(?:\.\d+)?)\s*sao/g,
      type: 'specific'
    },
    // "trên 4 sao", "từ 4 sao"
    {
      regex: /(?:trên|tu|từ)\s*(\d+(?:\.\d+)?)\s*sao/g,
      type: 'minimum'
    }
  ];
  
  for (const pattern of ratingPatterns) {
    const matches = [...normalizedMessage.matchAll(pattern.regex)];
    if (matches.length > 0) {
      const match = matches[0];
      
      if (pattern.type === 'range') {
        return {
          hasRatingRequest: true,
          minRating: parseFloat(match[1]),
          maxRating: parseFloat(match[2]),
          type: 'range'
        };
      } else if (pattern.type === 'specific_decimal') {
        // THÊM: Xử lý rating thập phân như 3.6, 3.7, 3.8, 3.9
        const rating = parseFloat(match[1].replace(',', '.'));
        return {
          hasRatingRequest: true,
          minRating: rating,
          maxRating: rating + 0.1, // Khoảng hẹp hơn cho rating thập phân
          type: 'specific'
        };
      } else if (pattern.type === 'specific') {
        // Existing logic for whole numbers
        const rating = parseFloat(match[1]);
        return {
          hasRatingRequest: true,
          minRating: rating,
          maxRating: rating < 5 ? rating + 0.5 : 5,
          type: 'specific'
        };
      } else if (pattern.type === 'minimum') {
        return {
          hasRatingRequest: true,
          minRating: parseFloat(match[1]),
          maxRating: 5,
          type: 'minimum'
        };
      }
    }
  }
  
  return { hasRatingRequest: false };
}

/**
 * Tìm kiếm theo rating NGHIÊM NGẶT - KHÔNG THAY ĐỔI
 */
async function searchToursByRatingStrict(minRating, maxRating, limit = 20) {
  try {
    const allTours = await getAllTours(1000);

    let results = allTours.filter(tour => {
      const rating = parseFloat(tour.rating || 0);
      
      // Bỏ qua tour không có rating hoặc rating = 0
      if (!rating || rating <= 0) return false;

      // Kiểm tra khoảng rating với độ chính xác cao hơn
      if (rating < minRating) return false;
      if (maxRating < 5 && rating > maxRating) return false; // Chỉ áp dụng max nếu không phải 5 sao
      if (maxRating === 5 && rating < minRating) return false; // Với 5 sao, chỉ cần >= minRating

      return true;
    });

    // Sort theo rating từ cao xuống thấp
    results = results.sort((a, b) => {
      const ratingA = parseFloat(a.rating || 0);
      const ratingB = parseFloat(b.rating || 0);
      return ratingB - ratingA;
    });

    console.log(`⭐ Strict rating search: Found ${results.length} tours with rating ${minRating}-${maxRating}`);
    return results.slice(0, limit);
    
  } catch (err) {
    console.error("Error in searchToursByRatingStrict:", err.message);
    return [];
  }
}

/**
 * Tìm kiếm theo giá NGHIÊM NGẶT với location filter - CẢI THIỆN CHÍNH XÁC LOCATION
 */
async function searchToursByPriceStrict(minPrice, maxPrice, location = '', limit = 20) {
  try {
    const allTours = await getAllTours(1000);
    const normLocation = location ? normalizeVietnamese(location).toLowerCase() : '';

    let results = allTours.filter(tour => {
      const price = parseInt(tour.price_adult || tour.price || 0);
      
      if (!price || price <= 0) return false;

      // Logic giá không thay đổi
      if (maxPrice && maxPrice > 0) {
        // Khoảng giá từ min đến max
        if (price < minPrice || price > maxPrice) return false;
      } else {
        // Giá cụ thể: tìm từ giá này trở lên (không có upper limit)
        if (price < minPrice) return false;
      }

      // CẢI THIỆN: Lọc theo location CHÍNH XÁC HƠN
      if (normLocation) {
        const tourLoc = normalizeVietnamese(tour.location || '').toLowerCase();
        const cateName = normalizeVietnamese(tour.cateID?.name || '').toLowerCase();
        const tourName = normalizeVietnamese(tour.name || '').toLowerCase();
        
        // Mapping chính xác cho các thành phố lớn
        let targetLocation = normLocation;
        if (normLocation.includes('ho chi minh') || normLocation.includes('hồ chí minh') || 
            normLocation.includes('hcm') || normLocation.includes('saigon') || 
            normLocation.includes('sài gòn') || normLocation.includes('sg')) {
          targetLocation = 'ho chi minh';
        } else if (normLocation.includes('ha noi') || normLocation.includes('hà nội') || 
                   normLocation.includes('hn')) {
          targetLocation = 'ha noi';
        } else if (normLocation.includes('da nang') || normLocation.includes('đà nẵng') || 
                   normLocation.includes('dn')) {
          targetLocation = 'da nang';
        }
        
        // Tìm kiếm chính xác theo location được normalize
        const locationMatches = 
          tourLoc.includes(targetLocation) || 
          cateName.includes(targetLocation) || 
          tourName.includes(targetLocation);
          
        // Fallback: tìm theo location gốc nếu không match
        const fallbackMatches = 
          tourLoc.includes(normLocation) || 
          cateName.includes(normLocation) || 
          tourName.includes(normLocation);
        
        if (!locationMatches && !fallbackMatches) {
          return false;
        }
      }

      return true;
    });

    // Sort theo giá từ thấp đến cao (để hiển thị giá gần yêu cầu trước)
    results = results.sort((a, b) => {
      const priceA = parseInt(a.price_adult || a.price || 0);
      const priceB = parseInt(b.price_adult || b.price || 0);
      return priceA - priceB;
    });

    console.log(`💰 Strict price search: Found ${results.length} tours for price ${minPrice}${maxPrice ? `-${maxPrice}` : '+'} VND${location ? ` at ${location}` : ''}`);
    return results.slice(0, limit);
    
  } catch (err) {
    console.error("Error in searchToursByPriceStrict:", err.message);
    return [];
  }
}

/**
 * Tìm kiếm theo từ khóa NGHIÊM NGẶT - KHÔNG THAY ĐỔI
 */
async function searchByKeywordsStrict(keywords, limit = 15) {
  try {
    const allTours = await getAllTours(1000);
    
    const results = allTours.filter(tour => {
      let matchScore = 0;
      const tourName = normalizeVietnamese(tour.name || '').toLowerCase();
      const tourDesc = normalizeVietnamese(tour.description || '').toLowerCase();
      const tourLoc = normalizeVietnamese(tour.location || '').toLowerCase();
      const cateName = normalizeVietnamese(tour.cateID?.name || '').toLowerCase();
      
      keywords.forEach(keyword => {
        const normKeyword = normalizeVietnamese(keyword).toLowerCase();
        
        if (tourName.includes(normKeyword)) matchScore += 10;
        if (cateName.includes(normKeyword)) matchScore += 8;
        if (tourLoc.includes(normKeyword)) matchScore += 5;
        if (tourDesc.includes(normKeyword)) matchScore += 3;
      });
      
      return matchScore >= 5;
    });
    
    const sortedResults = results.sort((a, b) => {
      let scoreA = 0, scoreB = 0;
      
      keywords.forEach(keyword => {
        const normKeyword = normalizeVietnamese(keyword).toLowerCase();
        
        if (normalizeVietnamese(a.name || '').toLowerCase().includes(normKeyword)) scoreA += 10;
        if (normalizeVietnamese(a.cateID?.name || '').toLowerCase().includes(normKeyword)) scoreA += 8;
        if (normalizeVietnamese(a.location || '').toLowerCase().includes(normKeyword)) scoreA += 5;
        
        if (normalizeVietnamese(b.name || '').toLowerCase().includes(normKeyword)) scoreB += 10;
        if (normalizeVietnamese(b.cateID?.name || '').toLowerCase().includes(normKeyword)) scoreB += 8;
        if (normalizeVietnamese(b.location || '').toLowerCase().includes(normKeyword)) scoreB += 5;
      });
      
      return scoreB - scoreA;
    });
    
    return sortedResults.slice(0, limit);
    
  } catch (error) {
    console.error("Error in searchByKeywordsStrict:", error.message);
    return [];
  }
}

/**
 * Format giá tiền
 */
function formatPrice(price) {
  if (price >= 1000000) {
    return `${(price / 1000000).toFixed(price % 1000000 === 0 ? 0 : 1)}tr`;
  } else if (price >= 1000) {
    return `${(price / 1000).toFixed(0)}k`;
  }
  return price.toString();
}

/**
 * Normalize Vietnamese text
 */
function normalizeVietnamese(str) {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd');
}

/**
 * Check if message is asking about booking instructions
 */
function isAskingAboutBooking(message) {
  const bookingKeywords = [
    'đặt vé',
    'đặt tour',
    'mua vé',
    'book tour',
    'booking',
    'hướng dẫn đặt',
    'cách đặt',
    'làm sao để đặt',
    'quy trình đặt',
    'thủ tục đặt'
  ];
  
  const normalizedMsg = normalizeVietnamese(message.toLowerCase());
  return bookingKeywords.some(keyword => 
    normalizedMsg.includes(normalizeVietnamese(keyword.toLowerCase()))
  );
}

/**
 * Get booking instructions message
 */
function getBookingInstructions() {
  return `Hướng dẫn đặt tour trên ứng dụng Eksora:

1. Chọn tour du lịch
- Tìm kiếm điểm đến hoặc chọn từ danh sách gợi ý
- Nhấn vào tour mong muốn để xem chi tiết

2. Xem thông tin tour
- Xem mô tả, giá vé, đánh giá và dịch vụ kèm theo
- Chọn thêm dịch vụ (ăn uống, đi chợ, hướng dẫn viên...) nếu cần
- Nhấn "Đặt ngay" để tiếp tục

3. Chọn ngày và số lượng vé  
- Chọn ngày tham gia tour
- Chọn số lượng vé người lớn/trẻ em
- Nhấn "Đặt ngay"

4. Nhập thông tin liên hệ
- Điền Họ tên, Số điện thoại, Email
- Kiểm tra lại thông tin đặt vé
- Nhấn "Xác nhận"

5. Thanh toán
- Chọn phương thức: Ví PayOS hoặc ZaloPay
- Nhập mã ưu đãi (nếu có)
- Quét mã QR hoặc chuyển khoản
- Lưu ý nhập đúng số tiền và nội dung CK

6. Nhận vé điện tử qua email hoặc trong mục "Vé" trên ứng dụng

Bạn cần hỗ trợ thêm thông tin gì không?`;
}

/**
 * Main chat endpoint với logic cải thiện - Logic first, AI second
 */
router.post('/', async (req, res) => {
  const { message: userMessage, userId } = req.body;

  try {
    // Validate input
    if (!userMessage || typeof userMessage !== 'string' || userMessage.trim().length === 0) {
      return res.json({ 
        reply: "Bạn chưa nhập nội dung. Tôi có thể giúp bạn tìm vé tham quan. Bạn muốn đi đâu?" 
      });
    }

    const trimmedMessage = userMessage.trim();

    // === PRIORITY 1: Handle greetings ===
    const greetingKeywords = ['chào', 'hello', 'hi', 'xin chào', 'alo', 'hey'];
    const lowerMsg = trimmedMessage.toLowerCase();
    if (greetingKeywords.some(k => lowerMsg.includes(k))) {
      return res.json({
        reply: "Xin chào! Tôi là trợ lý du lịch AI. Bạn muốn tìm vé tham quan, xem ưu đãi hay cần tư vấn gì không?"
      });
    }

    // === NEW PRIORITY: Check for booking instructions request ===
    if (isAskingAboutBooking(trimmedMessage)) {
      return res.json({
        reply: getBookingInstructions(),
        searchType: 'booking_instructions'
      });
    }

    // === PRIORITY 2: Logic-first search ===
    console.log('🔧 Trying logic-first search...');
    const logicResult = await logicFirstSearch(trimmedMessage);
    
    if (logicResult.success) {
      const formattedTours = logicResult.tours.slice(0, 15).map(formatTourInfo);
      
      return res.json({
        reply: logicResult.message,
        tours: formattedTours,
        totalTours: logicResult.tours.length,
        searchType: logicResult.searchType,
        category: logicResult.category || null,
        source: 'logic'
      });
    }

    // === PRIORITY 3: AI-enhanced search (chỉ khi logic thất bại) ===
    if (isGeminiConfigured()) {
      console.log('🤖 Logic failed, trying AI-enhanced search...');
      
      const aiResult = await aiEnhancedSearch(trimmedMessage);
      
      if (aiResult) {
        const formattedTours = aiResult.tours.slice(0, 15).map(formatTourInfo);
        
        return res.json({
          reply: aiResult.message,
          tours: formattedTours,
          totalTours: aiResult.tours.length,
          searchType: aiResult.searchType,
          category: aiResult.category || null,
          analysis: aiResult.analysis ? {
            location: aiResult.analysis.location,
            province: aiResult.analysis.province,
            confidence: aiResult.analysis.confidence,
            reasoning: aiResult.analysis.reasoning
          } : null,
          source: 'ai'
        });
      }
    }

    // === PRIORITY 4: Fallback suggestions (rất hạn chế) ===
    console.log('📱 Both logic and AI failed, showing limited fallback...');
    
    const allTours = await getAllTours(1000);
    if (allTours.length > 0) {
      const popularTours = allTours
        .filter(tour => tour.rating && tour.rating >= 4.5)
        .sort((a, b) => (b.rating || 0) - (a.rating || 0))
        .slice(0, 6);
        
      if (popularTours.length > 0) {
        const formattedTours = popularTours.map(formatTourInfo);
        return res.json({
          reply: "Tôi chưa hiểu rõ yêu cầu của bạn. Dưới đây là một số vé tham quan nổi bật:",
          tours: formattedTours,
          totalTours: popularTours.length,
          searchType: 'popular_suggestion',
          source: 'fallback'
        });
      }
    }

    return res.json({
      reply: "Xin lỗi, tôi chưa thể hiểu yêu cầu của bạn. Bạn có thể hỏi về địa điểm du lịch, giá vé, hoặc đánh giá các tour cụ thể."
    });

  } catch (error) {
    console.error('Error processing request:', error);
    return res.status(500).json({
      reply: "Đã có lỗi xảy ra. Vui lòng thử lại sau."
    });
  }
});

module.exports = router;