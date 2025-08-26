const { mainAPI } = require('../config/api');

/**
 * Lấy tất cả tours với khả năng search thông minh
 * @param {number} limit - Giới hạn số kết quả
 * @returns {Array} - Mảng tất cả tours
 */
async function getAllTours(limit = 1000) {
  try {
    console.log(`🔍 Fetching all tours for search (limit: ${limit})`);
    
    const response = await mainAPI.get('/api/tours', {
      params: { limit }
    });
    
    const tours = response.data || [];
    console.log(`✅ Found ${tours.length} total tours`);
    
    return tours;
  } catch (error) {
    console.error(`❌ Error fetching all tours:`, error.message);
    return [];
  }
}

/**
 * Tìm kiếm tours thông minh theo AI analysis
 * @param {string} searchQuery - Query từ user
 * @param {Object} aiResult - Kết quả từ OpenRouter
 * @returns {Array} - Mảng tours phù hợp
 */
async function searchToursWithAI(searchQuery, aiResult) {
  try {
    console.log(`🤖 AI-powered search for: "${searchQuery}"`);
    console.log(`🎯 AI extracted info:`, aiResult);
    
    // Lấy tất cả tours để tìm kiếm
    const allTours = await getAllTours();
    
    if (allTours.length === 0) {
      return [];
    }
    
    // Tạo search criteria từ AI result
    const searchCriteria = {
      query: searchQuery.toLowerCase(),
      location: aiResult.location?.toLowerCase() || '',
      specificPlace: aiResult.specificPlace?.toLowerCase() || '',
      tourType: aiResult.tourType?.toLowerCase() || '',
      keywords: aiResult.keywords || []
    };
    
    console.log(`🔍 Search criteria:`, searchCriteria);
    
    // Tìm kiếm và score tours
    const searchResults = allTours.map(tour => {
      const score = calculateTourRelevanceScore(tour, searchCriteria);
      return { tour, score };
    })
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(result => result.tour);
    
    console.log(`✅ Found ${searchResults.length} relevant tours`);
    return searchResults.slice(0, 20); // Giới hạn 20 kết quả tốt nhất
    
  } catch (error) {
    console.error(`❌ Error in AI tour search:`, error.message);
    return [];
  }
}

/**
 * Tính điểm relevance của tour theo search criteria
 * @param {Object} tour - Tour object
 * @param {Object} criteria - Search criteria
 * @returns {number} - Relevance score (0-100)
 */
function calculateTourRelevanceScore(tour, criteria) {
  let score = 0;
  
  const tourName = tour.name?.toLowerCase() || '';
  const tourDescription = tour.description?.toLowerCase() || '';
  const tourLocation = tour.location?.toLowerCase() || '';
  const categoryName = tour.cateID?.name?.toLowerCase() || '';
  
  // Tìm kiếm trong tên tour (trọng số cao nhất)
  if (tourName.includes(criteria.query)) {
    score += 40;
  }
  if (criteria.location && tourName.includes(criteria.location)) {
    score += 35;
  }
  if (criteria.specificPlace && tourName.includes(criteria.specificPlace)) {
    score += 30;
  }
  
  // Tìm kiếm trong category (trọng số cao)
  if (criteria.location && categoryName.includes(criteria.location)) {
    score += 25;
  }
  if (criteria.specificPlace && categoryName.includes(criteria.specificPlace)) {
    score += 20;
  }
  
  // Tìm kiếm trong location field
  if (criteria.location && tourLocation.includes(criteria.location)) {
    score += 15;
  }
  if (criteria.specificPlace && tourLocation.includes(criteria.specificPlace)) {
    score += 15;
  }
  
  // Tìm kiếm trong description
  if (tourDescription.includes(criteria.query)) {
    score += 10;
  }
  if (criteria.location && tourDescription.includes(criteria.location)) {
    score += 8;
  }
  if (criteria.specificPlace && tourDescription.includes(criteria.specificPlace)) {
    score += 8;
  }
  
  // Tìm kiếm theo keywords
  criteria.keywords.forEach(keyword => {
    const kw = keyword.toLowerCase();
    if (tourName.includes(kw)) score += 5;
    if (tourDescription.includes(kw)) score += 3;
    if (categoryName.includes(kw)) score += 4;
  });
  
  // Bonus cho tour có rating cao
  if (tour.rating && tour.rating >= 4.5) {
    score += 5;
  }
  
  // Bonus cho tour active
  if (tour.status === 'active') {
    score += 2;
  }
  
  return Math.min(score, 100); // Cap at 100
}

/**
 * Lấy tours từ API server chính theo categoryId (giữ lại function cũ)
 * @param {string} categoryId - ID của category
 * @param {string} categoryName - Tên của category (để debug)
 * @returns {Array} - Mảng các tour
 */
async function getToursByCategoryId(categoryId, categoryName) {
  try {
    console.log(`🔍 Fetching tours for categoryId: ${categoryId} (${categoryName})`);
    
    // Add validation
    if (!categoryId || !categoryName) {
      console.warn('⚠️ Missing categoryId or categoryName');
      return [];
    }

    // Thử endpoint 1: tours-by-location
    try {
      console.log(`📡 Trying API: /api/categories/tours-by-location?cateId=${categoryId}`);
      const response = await mainAPI.get(`/api/categories/tours-by-location`, {
        params: { cateId: categoryId }
      });
      
      if (response.data && Array.isArray(response.data)) {
        console.log(`📊 Got ${response.data.length} tours from API`);
        
        // Lọc tours theo categoryId hoặc category name
        const filteredTours = response.data.filter(tour => {
          if (!tour || !tour.cateID) {
            return false;
          }
          // Check by ID first
          if (tour.cateID._id === categoryId) {
            return true;
          }
          // Fallback to name check
          if (tour.cateID.name && 
              tour.cateID.name.toLowerCase() === categoryName.toLowerCase()) {
            return true;
          }
          return false;
        });
        
        console.log(`🎯 Filtered ${filteredTours.length} matching tours`);
        return filteredTours;
      }
    } catch (error) {
      console.log(`❌ Endpoint 1 failed:`, error.message);
    }

    // Thử endpoint 2: tours/category
    try {
      console.log(`📡 Trying API: /api/tours/category/${categoryId}`);
      const response = await mainAPI.get(`/api/tours/category/${categoryId}`);
      
      if (response.data && response.data.length > 0) {
        console.log(`📊 Endpoint 2 Response: ${response.data.length}`);
        return response.data;
      }
    } catch (error) {
      console.log(`❌ Endpoint 2 failed:`, error.message);
    }

    // Thử endpoint 3: tours với query parameter
    try {
      console.log(`📡 Trying API: /api/tours?categoryId=${categoryId}`);
      const response = await mainAPI.get(`/api/tours`, {
        params: { categoryId: categoryId }
      });
      
      if (response.data) {
        console.log(`📊 Endpoint 3 Response: ${response.data.length || 0}`);
        return response.data || [];
      }
    } catch (error) {
      console.log(`❌ Endpoint 3 failed:`, error.message);
    }

    console.log(`❌ All endpoints failed for categoryId: ${categoryId}`);
    return [];
    
  } catch (error) {
    console.error(`❌ Error fetching tours for categoryId ${categoryId}:`, error.message);
    return [];
  }
}

/**
 * Lấy thông tin chi tiết của một tour
 * @param {string} tourId - ID của tour
 * @returns {Object|null} - Tour object hoặc null
 */
async function getTourById(tourId) {
  try {
    console.log(`🔍 Fetching tour details for ID: ${tourId}`);
    
    const response = await mainAPI.get(`/api/tours/${tourId}`);
    
    if (response.data) {
      console.log(`✅ Found tour: ${response.data.name}`);
      return response.data;
    }
    
    return null;
  } catch (error) {
    console.error(`❌ Error fetching tour ${tourId}:`, error.message);
    return null;
  }
}

/**
 * Tìm kiếm tours theo từ khóa, có thể loại trừ các tour không liên quan
 * @param {string} keyword - Từ khóa tìm kiếm
 * @param {number} limit - Giới hạn số kết quả (mặc định 10)
 * @param {Array} excludeKeywords - Mảng từ khóa cần loại trừ (optional)
 * @returns {Array} - Mảng các tour
 */
async function searchTours(keyword, limit = 10, excludeKeywords = [], minRating = 0) {
  try {
    // Skip searches for booking instructions and greetings
    const bookingKeywords = ['cách đặt tour', 'hướng dẫn đặt', 'đặt tour như thế nào', 
                           'làm sao để đặt', 'hướng dẫn book tour'];
    if (bookingKeywords.some(k => keyword.toLowerCase().includes(k))) {
      return [];
    }

    const greetings = ['chao', 'hello', 'hi', 'xin chao', 'xin chào'];
    const normalizedKeyword = normalizeVietnamese(keyword).trim();
    if (greetings.includes(normalizedKeyword)) {
      return [];
    }

    console.log(`🔍 Tìm kiếm tour theo từ khóa: "${keyword}"`);
    const allTours = await getAllTours(1000);
    const lowerKeyword = normalizeVietnamese(keyword);
    
    // 1. Tìm theo category trước
    let results = allTours.filter(tour => {
      if (!tour.cateID || !tour.cateID.name) return false; // Skip if no valid category
      const category = normalizeVietnamese(tour.cateID.name);
      return category.includes(lowerKeyword);
    });

    // Log để debug
    console.log(`📊 Kết quả tìm theo category: ${results.length} tours`);
    
    // 2. Nếu không tìm thấy theo category, tìm theo tên tour
    if (results.length === 0) {
      results = allTours.filter(tour => {
        const tourName = normalizeVietnamese(tour.name || '');
        return tourName.includes(lowerKeyword);
      });
      console.log(`📊 Kết quả tìm theo tên: ${results.length} tours`);
    }

    // 3. Nếu vẫn không tìm thấy, tìm theo location
    if (results.length === 0) {
      results = allTours.filter(tour => {
        const location = normalizeVietnamese(tour.location || '');
        return location.includes(lowerKeyword);
      });
      console.log(`📊 Kết quả tìm theo location: ${results.length} tours`);
    }

    // Sort theo độ phù hợp và rating
    results = results.sort((a, b) => {
      // Ưu tiên tour có category match chính xác
      const aCatMatch = a.cateID && a.cateID.name ? 
        (normalizeVietnamese(a.cateID.name) === lowerKeyword ? 3 : 0) : 0;
      const bCatMatch = b.cateID && b.cateID.name ? 
        (normalizeVietnamese(b.cateID.name) === lowerKeyword ? 3 : 0) : 0;
      
      // Cộng điểm nếu tên tour match
      const aNameMatch = normalizeVietnamese(a.name || '').includes(lowerKeyword) ? 2 : 0;
      const bNameMatch = normalizeVietnamese(b.name || '').includes(lowerKeyword) ? 2 : 0;
      
      // Cộng điểm nếu location match
      const aLocMatch = normalizeVietnamese(a.location || '').includes(lowerKeyword) ? 1 : 0;
      const bLocMatch = normalizeVietnamese(b.location || '').includes(lowerKeyword) ? 1 : 0;

      // Tổng điểm match
      const aScore = aCatMatch + aNameMatch + aLocMatch;
      const bScore = bCatMatch + bNameMatch + bLocMatch;

      // Nếu điểm bằng nhau thì sort theo rating
      if (aScore === bScore) {
        return (b.rating || 0) - (a.rating || 0);
      }
      return bScore - aScore;
    });

    console.log(`✅ Tìm thấy ${results.length} tour cho từ khóa: "${keyword}"`);
    return results.slice(0, limit);
  } catch (error) {
    console.error(`❌ Lỗi tìm kiếm tour với từ khóa "${keyword}":`, error.message);
    return [];
  }
}

/**
 * Lấy tours phổ biến/nổi bật
 * @param {number} limit - Giới hạn số kết quả (mặc định 10)
 * @returns {Array} - Mảng các tour phổ biến
 */
async function getPopularTours(limit = 10) {
  try {
    console.log(`🔍 Fetching popular tours (limit: ${limit})`);
    
    const response = await mainAPI.get(`/api/tours/popular`, {
      params: { limit }
    });
    
    const tours = response.data || [];
    console.log(`✅ Found ${tours.length} popular tours`);
    
    return tours;
  } catch (error) {
    console.error(`❌ Error fetching popular tours:`, error.message);
    return [];
  }
}

/**
 * Lấy tất cả categories
 * @returns {Array} - Mảng các category
 */
async function getCategories() {
  try {
    console.log(`🔍 Fetching all categories`);
    
    const response = await mainAPI.get('/api/categories');
    const categories = response.data || [];
    
    console.log(`✅ Found ${categories.length} categories`);
    return categories;
  } catch (error) {
    console.error(`❌ Error fetching categories:`, error.message);
    return [];
  }
}

/**
 * Tìm kiếm nâng cao: theo tên, rating, giá, location
 * @param {Object} options - { keyword, location, sortBy, sortOrder, limit }
 * sortBy: 'rating' | 'price' | 'name'
 * sortOrder: 'desc' | 'asc'
 */
async function searchToursAdvanced(options = {}) {
  const {
    keyword = '',
    location = '',
    sortBy = 'rating',
    sortOrder = 'desc',
    limit = 10
  } = options;

  const allTours = await getAllTours(1000);
  const lowerKeyword = keyword.toLowerCase();
  const lowerLocation = location.toLowerCase();

  // Lọc theo tên, mô tả, location, category
  let filtered = allTours.filter(tour => {
    const name = (tour.name || '').toLowerCase();
    const desc = (tour.description || '').toLowerCase();
    const tourLocation = (tour.location || '').toLowerCase();
    const category = (tour.cateID?.name || '').toLowerCase();

    let match = true;
    if (lowerKeyword) {
      match = name.includes(lowerKeyword) || desc.includes(lowerKeyword) || category.includes(lowerKeyword);
    }
    if (lowerLocation) {
      match = match && (tourLocation.includes(lowerLocation) || category.includes(lowerLocation));
    }
    return match;
  });

  // Sắp xếp theo rating hoặc price hoặc name
  if (sortBy === 'rating') {
    filtered = filtered.sort((a, b) => {
      const rA = a.rating || 0;
      const rB = b.rating || 0;
      return sortOrder === 'desc' ? rB - rA : rA - rB;
    });
  } else if (sortBy === 'price') {
    filtered = filtered.sort((a, b) => {
      const pA = parseInt(a.price_adult || a.price || 0);
      const pB = parseInt(b.price_adult || b.price || 0);
      return sortOrder === 'desc' ? pB - pA : pA - pB;
    });
  } else if (sortBy === 'name') {
    filtered = filtered.sort((a, b) => {
      const nA = (a.name || '').localeCompare(b.name || '');
      return sortOrder === 'desc' ? -nA : nA;
    });
  }

  return filtered.slice(0, limit);
}

/**
 * Lấy thống kê số lượng booking của user theo từng category (địa điểm/tỉnh/thành)
 * @param {Array} bookings - Mảng booking của user (có trường tour/cateID)
 * @returns {Object} - { [categoryName]: count }
 */
function getUserBookingStatsByCategory(bookings) {
  const stats = {};
  if (!Array.isArray(bookings)) return stats;

  bookings.forEach(booking => {
    // booking.tour có thể là object hoặc id, cateID là object hoặc id
    let categoryName = '';
    if (booking.tour && booking.tour.cateID && booking.tour.cateID.name) {
      categoryName = booking.tour.cateID.name;
    } else if (booking.cateID && booking.cateID.name) {
      categoryName = booking.cateID.name;
    }
    if (categoryName) {
      stats[categoryName] = (stats[categoryName] || 0) + 1;
    }
  });

  return stats;
}

/**
 * Chuẩn hóa tiếng Việt về không dấu, lowerCase
 * @param {string} str
 * @returns {string}
 */
function normalizeVietnamese(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd');
}

/**
 * Mapping huyện/xã → tỉnh/thành
 */
const locationMapping = {
  'can gio': 'ho chi minh',
  'binh chanh': 'ho chi minh',
  'cu chi': 'ho chi minh',
  'hoc mon': 'ho chi minh',
  'thu duc': 'ho chi minh',
  'long thanh': 'dong nai',
  'nhon trach': 'dong nai',
  'vung tau': 'ba ria vung tau',
  'long hai': 'ba ria vung tau',
  'phan thiet': 'binh thuan'
};

/**
 * Lấy tour có giá cao nhất/thấp nhất hoặc đánh giá cao nhất/thấp nhất
 *
 * @param {string} keyword - Từ khóa hoặc địa điểm
 * @param {'price'|'rating'} field - Trường cần so sánh
 * @param {'max'|'min'} type - max hoặc min
 * @param {number} limit - Số lượng tour
 */
async function getTopToursByField(keyword, field = 'price', type = 'max', limit = 1) {
  console.log(`🎯 getTopToursByField called with:`, { keyword, field, type, limit });

  const allTours = await getAllTours(1000);
  let normKeyword = normalizeVietnamese(keyword);

  // Hàm lọc tour theo keyword
  const filterTours = (kw) => {
    if (!kw || !kw.trim()) return allTours;
    return allTours.filter(tour => {
      const name = normalizeVietnamese(tour.name || '');
      const location = normalizeVietnamese(tour.location || '');
      const category = normalizeVietnamese(tour.cateID?.name || '');
      return (
        name.includes(kw) ||
        location.includes(kw) ||
        category.includes(kw)
      );
    });
  };

  // 1. Thử lọc trực tiếp theo từ khóa
  let filtered = filterTours(normKeyword);
  console.log(`📊 Filtered tours by keyword "${keyword}": ${filtered.length}`);

  // 2. Nếu không thấy, thử map qua tỉnh/thành
  if (filtered.length === 0 && locationMapping[normKeyword]) {
    filtered = filterTours(locationMapping[normKeyword]);
    console.log(`📊 Filtered tours by mapped location: ${filtered.length}`);
  }

  // 3. Nếu keyword rỗng hoặc không tìm thấy, dùng tất cả tours
  if (filtered.length === 0) {
    filtered = allTours;
    console.log(`📊 Using all tours: ${filtered.length}`);
  }

  // 4. Sắp xếp theo yêu cầu
  const sortFn = (a, b) => {
    if (field === 'price') {
      const priceA = parseInt(a.price_adult || a.price || 0);
      const priceB = parseInt(b.price_adult || b.price || 0);
      return type === 'max' ? priceB - priceA : priceA - priceB;
    } else if (field === 'rating') {
      const ratingA = a.rating || 0;
      const ratingB = b.rating || 0;
      return type === 'max' ? ratingB - ratingA : ratingA - ratingB;
    }
    return 0;
  };

  let sorted = filtered.sort(sortFn);

  // Nếu chưa đủ số lượng, bổ sung thêm tour khác cho đủ limit (không trùng lặp)
  if (sorted.length < limit) {
    const existingIds = new Set(sorted.map(t => t._id || t.id));
    const extraSorted = [...allTours].sort(sortFn).filter(t => !existingIds.has(t._id || t.id));
    sorted = sorted.concat(extraSorted.slice(0, limit - sorted.length));
  }

  // Luôn trả về đúng số lượng yêu cầu (nếu có đủ tour)
  const result = sorted.slice(0, limit);

  console.log(`✅ Returning ${result.length}/${limit} tours sorted by ${field} (${type})`);
  console.log(`🏆 Top results:`, result.slice(0, 3).map(t => ({
    name: t.name,
    price: t.price_adult || t.price,
    rating: t.rating
  })));

  return result;
}

/**
 * Tìm kiếm linh hoạt: theo tên/location, số lượng, giá/rating cao/thấp nhất
 * @param {Object} options - { keyword, location, sortBy, sortOrder, limit, minRating }
 * sortBy: 'rating' | 'price' | 'name'
 * sortOrder: 'desc' | 'asc'
 * limit: số lượng tour trả về (ví dụ: 10, 50)
 */
async function searchToursFlexible(options = {}) {
  const {
    keyword = '',
    location = '',
    sortBy = 'rating',
    sortOrder = 'desc',
    limit = 10,
    minRating = 0
  } = options;

  // Chuẩn hóa từ khóa/location
  const normKeyword = normalizeVietnamese(keyword);
  const normLocation = normalizeVietnamese(location);

  // Lấy tất cả tours
  const allTours = await getAllTours(1000);

  // Lọc tour liên quan chặt chẽ (AND) theo tên hoặc location hoặc category
  let filtered = allTours.filter(tour => {
    const name = normalizeVietnamese(tour.name || '');
    const tourLocation = normalizeVietnamese(tour.location || '');
    const category = normalizeVietnamese(tour.cateID?.name || '');

    let match = true;
    if (normKeyword) {
      match = name.includes(normKeyword) || category.includes(normKeyword);
    }
    if (normLocation) {
      match = match && (tourLocation.includes(normLocation) || category.includes(normLocation));
    }
    return match;
  });

  // Lọc theo rating nếu cần
  if (minRating > 0) {
    filtered = filtered.filter(tour => tour.rating && tour.rating >= minRating);
  }

  // Sắp xếp theo rating hoặc price hoặc name
  if (sortBy === 'rating') {
    filtered = filtered.sort((a, b) => {
      const rA = a.rating || 0;
      const rB = b.rating || 0;
      return sortOrder === 'desc' ? rB - rA : rA - rB;
    });
  } else if (sortBy === 'price') {
    filtered = filtered.sort((a, b) => {
      const pA = parseInt(a.price_adult || a.price || 0);
      const pB = parseInt(b.price_adult || b.price || 0);
      return sortOrder === 'desc' ? pB - pA : pA - pB;
    });
  } else if (sortBy === 'name') {
    filtered = filtered.sort((a, b) => {
      const nA = (a.name || '').localeCompare(b.name || '');
      return sortOrder === 'desc' ? -nA : nA;
    });
  }

  return filtered.slice(0, limit);
}

/**
 * Chuyển đổi chuỗi giá thành số
 * Hỗ trợ các format: 1tr, 1.5tr, 2tr5, 2.5m, 500k, 1m, etc.
 */
function parsePriceString(priceStr) {
  if (!priceStr) return 0;
  
  // Chuẩn hóa chuỗi
  const normalized = priceStr.toLowerCase()
    .replace(/\s+/g, '')
    .replace(/\./g, '')
    .replace(/,/g, '')
    .replace(/đồng|vnd|d/g, '')
    .replace(/triệu|tr|trieu/g, 'tr')
    .replace(/nghìn|ngan|nghin|k/g, 'k')
    .replace(/m/g, 'tr');

  let multiplier = 1000; // Default in thousands
  let value = 0;

  if (normalized.includes('tr')) {
    // Handle "tr" format: 1tr, 2tr5, 1.5tr
    multiplier = 1000000;
    const parts = normalized.split('tr');
    value = parseFloat(parts[0]);
    if (parts[1]) {
      // Handle cases like "2tr5" = 2.5tr
      value += parseFloat(parts[1]) / 10;
    }
  } else if (normalized.includes('k')) {
    // Handle "k" format: 500k, 1500k
    multiplier = 1000;
    value = parseFloat(normalized.replace('k', ''));
  } else {
    // Handle raw numbers
    value = parseFloat(normalized);
  }

  return value * multiplier;
}

/**
 * Tìm tour theo khoảng giá hoặc giá cụ thể
 * @param {number} minPrice - Giá thấp nhất
 * @param {number|null} maxPrice - Giá cao nhất (null nếu chỉ tìm giá cụ thể)
 * @param {string} location - Địa điểm (tùy chọn)
 * @param {number} limit - Giới hạn kết quả
 * @returns {Array}
 */
async function searchToursByPrice(minPrice = 0, maxPrice = null, location = '', limit = 20) {
  try {
    const allTours = await getAllTours(1000);
    const normLocation = normalizeVietnamese(location);

    let results = allTours.filter(tour => {
      const price = parseInt(tour.price_adult || tour.price || 0);
      if (!price) return false;

      // Lọc theo giá
      if (maxPrice && maxPrice > 0) {
        if (price < minPrice || price > maxPrice) return false;
      } else {
        // Nếu chỉ có giá cụ thể, cho phép chênh lệch ±10%
        const lower = minPrice * 0.9;
        const upper = minPrice * 1.1;
        if (price < lower || price > upper) return false;
      }

      // Lọc theo location nếu có
      if (normLocation) {
        const tourLoc = normalizeVietnamese(tour.location || '');
        const cateName = normalizeVietnamese(tour.cateID?.name || '');
        return tourLoc.includes(normLocation) || cateName.includes(normLocation);
      }

      return true;
    });

    // Sort theo giá tăng dần
    results = results.sort((a, b) => {
      const pA = parseInt(a.price_adult || a.price || 0);
      const pB = parseInt(b.price_adult || b.price || 0);
      return pA - pB;
    });

    return results.slice(0, limit);
  } catch (err) {
    console.error("❌ Lỗi searchToursByPrice:", err.message);
    return [];
  }
}

/**
 * Tìm tour theo rating
 */
async function searchToursByRating(minRating = 0, maxRating = 5, location = '', limit = 20) {
  try {
    const allTours = await getAllTours(1000);
    const normLocation = normalizeVietnamese(location);

    let results = allTours.filter(tour => {
      const rating = tour.rating || 0;
      if (rating < minRating || rating > maxRating) return false;

      if (normLocation) {
        const tourLoc = normalizeVietnamese(tour.location || '');
        const cateName = normalizeVietnamese(tour.cateID?.name || '');
        return tourLoc.includes(normLocation) || cateName.includes(normLocation);
      }

      return true;
    });

    return results.sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, limit);
  } catch (err) {
    console.error("Error searchToursByRating:", err.message);
    return [];
  }
}

/**
 * Parse rating range từ text
 */
function parseRatingRange(text) {
  const match = text.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*sao|(\d+(?:\.\d+)?)\s*sao/i);
  if (match) {
    if (match[3]) {
      // Single rating: "4 sao"
      return { min: parseFloat(match[3]), max: parseFloat(match[3]) };
    } else {
      // Range: "3-5 sao"
      return { min: parseFloat(match[1]), max: parseFloat(match[2]) };
    }
  }
  return { min: null, max: null };
}

/**
 * Smart price search với tolerance
 */
async function searchToursByPriceSmart(minPrice, maxPrice, location, limit, options = {}) {
  const { tolerancePct = 10 } = options;
  
  // Thử exact match trước
  let results = await searchToursByPrice(minPrice, maxPrice, location, limit);
  
  // Nếu không có kết quả, thử với tolerance
  if (results.length === 0 && tolerancePct > 0) {
    const toleranceAmount = minPrice * (tolerancePct / 100);
    const newMin = Math.max(0, minPrice - toleranceAmount);
    const newMax = maxPrice ? maxPrice + toleranceAmount : minPrice + toleranceAmount;
    
    results = await searchToursByPrice(newMin, newMax, location, limit);
  }
  
  return results;
}

/**
 * Parse price loose - version linh hoạt hơn
 */
function parsePriceLoose(priceStr) {
  return parsePriceString(priceStr); // Sử dụng hàm có sẵn
}

module.exports = {
  searchToursByPrice,
  getAllTours,
  searchToursWithAI,
  calculateTourRelevanceScore,
  getToursByCategoryId,
  getTourById,
  searchTours,
  getPopularTours,
  getCategories,
  searchToursAdvanced,
  getUserBookingStatsByCategory,
  getTopToursByField,
  searchToursFlexible,
  searchToursByPrice,
  parsePriceString,
  searchToursByRating,
  searchToursByPriceSmart, 
  parseRatingRange, 
  parsePriceLoose
};

// TEST EXPORTS (chỉ để kiểm tra, có thể xóa sau khi test)
if (require.main === module) {
  const exported = module.exports;
  console.log('🧩 tourService exports:');
  Object.keys(exported).forEach(fn => {
    console.log(`- ${fn}:`, typeof exported[fn]);
  });
}