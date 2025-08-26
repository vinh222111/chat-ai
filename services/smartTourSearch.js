const { mainAPI } = require('../config/api');
const categories = require('../categories');

// Tạo alias mapping cho các địa điểm
const locationAliases = {
  'hà nội': ['hanoi', 'ha noi', 'thủ đô', 'thu do'],
  'hồ chí minh': ['ho chi minh', 'tphcm', 'sài gòn', 'saigon', 'hcm', 'tp hcm'],
  'đà lạt': ['da lat', 'dalat', 'lâm đồng'],
  'phú quốc': ['phu quoc', 'đảo phú quốc', 'dao phu quoc'],
  'hạ long': ['ha long', 'halong', 'vịnh hạ long', 'vinh ha long'],
  'sa pa': ['sapa', 'sa pa'],
  'nha trang': ['nhatrang', 'nha trang', 'khánh hòa'],
  'hội an': ['hoi an', 'hoian'],
  'đà nẵng': ['da nang', 'danang'],
  'vũng tàu': ['vung tau', 'bà rịa vũng tàu', 'ba ria vung tau'],
  'cần thơ': ['can tho', 'cantho'],
  // ...thêm các alias khác nếu cần...
};

// Thêm hàm nhận diện greeting
function isGreetingQuery(query) {
  const greetings = ['chào', 'xin chào', 'hello', 'hi', 'chao'];
  const lower = query.toLowerCase();
  return greetings.some(greet => lower.includes(greet));
}

/**
 * Phân tích truy vấn tìm kiếm tự động nhận diện địa điểm từ categories và alias
 * @param {string} query
 * @returns {Object}
 */
function analyzeSearchQuery(query) {
  // Nếu là greeting thì trả về action 'general'
  if (isGreetingQuery(query)) {
    return {
      locations: [],
      specificPlaces: [],
      keywords: [],
      intent: 'general',
      confidence: 1,
      action: 'general'
    };
  }

  const lowerQuery = query.toLowerCase();
  const locations = [];
  const specificPlaces = [];
  const keywords = lowerQuery.split(' ').filter(w => w.length > 2);

  // Tìm theo tên category
  categories.forEach(cat => {
    const catName = cat.name.toLowerCase();
    if (lowerQuery.includes(catName)) {
      locations.push(cat.name);
    }
    // Kiểm tra alias
    if (locationAliases[catName]) {
      locationAliases[catName].forEach(alias => {
        if (lowerQuery.includes(alias)) {
          locations.push(cat.name);
        }
      });
    }
  });

  // Tìm các địa danh cụ thể (phường/xã/điểm tham quan) nếu có
  // Ví dụ: nếu câu hỏi chứa "Cần Giờ", "Dinh Độc Lập", "Chùa Một Cột"...
  // Chỉ cần lấy các từ có độ dài > 2 và không trùng với tên category
  keywords.forEach(word => {
    if (
      !locations.some(loc => loc.toLowerCase().includes(word)) &&
      !Object.values(locationAliases).flat().includes(word)
    ) {
      specificPlaces.push(word);
    }
  });

  // Loại bỏ trùng lặp
  const uniqueLocations = [...new Set(locations)];
  const uniqueSpecificPlaces = [...new Set(specificPlaces)];

  return {
    locations: uniqueLocations,
    specificPlaces: uniqueSpecificPlaces,
    keywords,
    intent: uniqueSpecificPlaces.length > 0 ? 'specific_place' : (uniqueLocations.length > 0 ? 'search_location' : 'general_info'),
    confidence: uniqueLocations.length > 0 || uniqueSpecificPlaces.length > 0 ? 0.8 : 0.5
  };
}

/**
 * Lấy tất cả tours từ API
 * @returns {Array}
 */
async function getAllToursForSearch() {
  try {
    const response = await mainAPI.get('/api/tours', { params: { limit: 2000 } });
    return response.data || [];
  } catch (error) {
    return [];
  }
}

/**
 * Tìm tours liên quan, không trùng lặp giữa category và địa điểm cụ thể
 * @param {Array} allTours
 * @param {Object} analysis
 * @param {string} originalQuery
 * @returns {Array} - [{tour, score}]
 */
function findRelevantTours(allTours, analysis, originalQuery) {
  // Nếu là greeting thì không trả về tour nào
  if (analysis.intent === 'general' || analysis.action === 'general') {
    return [];
  }

  const lowerQuery = originalQuery.toLowerCase();
  let filtered = [];
  let usedTourIds = new Set();

  // 1. Nếu có specificPlaces, lọc theo địa điểm cụ thể
  if (analysis.specificPlaces && analysis.specificPlaces.length > 0) {
    filtered = allTours.filter(tour => {
      const name = (tour.name || '').toLowerCase();
      const desc = (tour.description || '').toLowerCase();
      return analysis.specificPlaces.some(place => {
        const p = place.toLowerCase();
        return name.includes(p) || desc.includes(p);
      });
    }).map(tour => {
      usedTourIds.add(tour._id || tour.id);
      return { tour, score: 100 };
    });
  }

  // 2. Nếu chỉ có locations, lọc theo category, loại bỏ tour đã xuất hiện ở bước trên
  if (
    analysis.locations &&
    analysis.locations.length > 0 &&
    (!analysis.specificPlaces || analysis.specificPlaces.length === 0)
  ) {
    const locationFiltered = allTours.filter(tour => {
      const tourLocation = (tour.location || '').toLowerCase();
      const categoryName = (tour.cateID?.name || '').toLowerCase();
      const tourId = tour._id || tour.id;
      if (usedTourIds.has(tourId)) return false;
      return analysis.locations.some(location => {
        const l = location.toLowerCase();
        return tourLocation.includes(l) || categoryName.includes(l);
      });
    }).map(tour => {
      return { tour, score: 60 };
    });
    filtered = filtered.concat(locationFiltered);
    locationFiltered.forEach(item => usedTourIds.add(item.tour._id || item.tour.id));
  }

  // 3. Nếu không có locations hoặc specificPlaces, lọc theo từ khóa/tourTypes/query
  if (
    (!analysis.locations || analysis.locations.length === 0) &&
    (!analysis.specificPlaces || analysis.specificPlaces.length === 0)
  ) {
    const keywordFiltered = allTours.filter(tour => {
      const tourName = (tour.name || '').toLowerCase();
      const tourDesc = (tour.description || '').toLowerCase();
      const categoryName = (tour.cateID?.name || '').toLowerCase();
      const tourId = tour._id || tour.id;
      if (usedTourIds.has(tourId)) return false;
      let matched = false;
      if (analysis.keywords) {
        matched = analysis.keywords.some(kw => {
          const k = kw.toLowerCase();
          return tourName.includes(k) || tourDesc.includes(k) || categoryName.includes(k);
        });
      }
      if (!matched) {
        matched = tourName.includes(lowerQuery) || tourDesc.includes(lowerQuery);
      }
      return matched;
    }).map(tour => {
      return { tour, score: 30 };
    });
    filtered = filtered.concat(keywordFiltered);
    keywordFiltered.forEach(item => usedTourIds.add(item.tour._id || item.tour.id));
  }

  // Bonus scoring
  filtered = filtered.map(item => {
    let score = item.score;
    const tour = item.tour;
    if (tour.rating >= 4.5) score += 5;
    if (tour.rating >= 4.0) score += 3;
    if (tour.status === 'active') score += 2;
    return { tour, score };
  });

  return filtered;
}

module.exports = {
  analyzeSearchQuery,
  getAllToursForSearch,
  findRelevantTours
};
