const categories = require('../categories');

// Mapping các cách gọi tên khác nhau
const locationAliases = {
  'hà nội': ['hanoi', 'ha noi', 'thủ đô', 'thu do'],
  'hồ chí minh': ['ho chi minh', 'tphcm', 'sài gòn', 'saigon', 'hcm', 'tp hcm'],
  'đà lạt': ['da lat', 'dalat', 'đà lạt', 'lâm đồng'],
  'phú quốc': ['phu quoc', 'đảo phú quốc', 'dao phu quoc'],
  'hạ long': ['ha long', 'halong', 'vịnh hạ long', 'vinh ha long'],
  'sa pa': ['sapa', 'sa pa'],
  'nha trang': ['nhatrang', 'nha trang', 'khánh hòa'],
  'hội an': ['hoi an', 'hoian'],
  'đà nẵng': ['da nang', 'danang'],
  'vũng tàu': ['vung tau', 'bà rịa vũng tàu', 'ba ria vung tau'],
  'cần thơ': ['can tho', 'cantho'],
  'hà giang': ['ha giang', 'hagiang'],
  'an giang': ['angiang', 'an giang'],
  'lào cai': ['lao cai', 'laocai'],
  'quảng ninh': ['quang ninh', 'quangninh'],
  'bình thuận': ['binh thuan', 'mũi né', 'mui ne'],
  'bình định': ['binh dinh', 'quy nhon', 'quy nhơn'],
  'kiên giang': ['kien giang', 'kiengiang'],
  'hòa bình': ['hoa binh', 'mai châu', 'mai chau'],
  'ninh bình': ['ninh binh', 'tam cốc', 'tam coc'],
  'quảng nam': ['quang nam', 'quangnam'],
  'quảng bình': ['quang binh', 'phong nha', 'động thiên đường'],
  'thanh hóa': ['thanh hoa', 'sầm sơn', 'sam son'],
  'cao bằng': ['cao bang', 'bản giốc', 'ban gioc'],
  'bắc kạn': ['bac kan', 'ba bể', 'ba be'],
  'tây ninh': ['tay ninh', 'núi bà đen', 'nui ba den']
};

// Mapping địa điểm nhỏ → tỉnh/thành
const smallLocationToProvince = {
  'ta cu': 'bình thuận',
  'núi tà cú': 'bình thuận',
  'chùa tà cú': 'bình thuận',
  'deo hai van': 'đà nẵng', // Thêm mapping này
  'đèo hải vân': 'đà nẵng',
  // Nếu muốn mở rộng: 'deo hai van': 'thừa thiên huế',
  // Thêm các địa điểm nhỏ khác nếu cần
};

/**
 * Chuẩn hóa chuỗi tiếng Việt không dấu
 * @param {string} str - Chuỗi cần chuẩn hóa
 * @returns {string} - Chuỗi đã được chuẩn hóa
 */
function normalizeVietnamese(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd');
}

/**
 * Tìm kiếm category theo tên địa điểm hoặc alias, ưu tiên địa danh nhỏ trước
 * @param {string} locationName - Tên địa điểm cần tìm
 * @returns {Object|null} - Category object hoặc null nếu không tìm thấy
 */
function findCategoryByName(locationName) {
  if (!locationName || typeof locationName !== 'string') {
    return null;
  }

  const normalizedInput = normalizeVietnamese(locationName.trim());
  console.log(`🔍 Searching for location: "${normalizedInput}"`);

  // 0. Ưu tiên tìm alias hoặc địa danh nhỏ (ví dụ: "củ chi", "địa đạo củ chi")
  const aliasMap = [
    { keywords: ['củ chi', 'cu chi', 'địa đạo củ chi', 'dia dao cu chi'], cate: 'Củ Chi' },
    { keywords: ['cần giờ', 'can gio', 'khu sinh quyển cần giờ'], cate: 'Cần Giờ' },
    // Thêm các địa danh nhỏ khác nếu cần
  ];
  for (const alias of aliasMap) {
    if (alias.keywords.some(k => normalizedInput.includes(normalizeVietnamese(k)))) {
      const found = categories.find(cat => normalizeVietnamese(cat.name).includes(normalizeVietnamese(alias.cate)));
      if (found) {
        console.log(`✅ Alias/small location match: ${found.name}`);
        return found;
      }
    }
  }

  // 1. Tìm trực tiếp theo tên chính xác (không dấu)
  let foundCategory = categories.find(cat =>
    normalizeVietnamese(cat.name) === normalizedInput
  );
  if (foundCategory) {
    console.log(`✅ Direct match found: ${foundCategory.name}`);
    return foundCategory;
  }

  // 2. Tìm theo aliases (tỉnh/thành lớn)
  for (const [mainName, aliases] of Object.entries(locationAliases)) {
    if (
      aliases.some(alias =>
        normalizedInput.includes(normalizeVietnamese(alias)) ||
        normalizeVietnamese(alias).includes(normalizedInput)
      ) ||
      normalizedInput.includes(normalizeVietnamese(mainName))
    ) {
      foundCategory = categories.find(cat =>
        normalizeVietnamese(cat.name).includes(normalizeVietnamese(mainName))
      );
      if (foundCategory) {
        console.log(`✅ Alias match found: ${foundCategory.name} (via ${mainName})`);
        return foundCategory;
      }
    }
  }

  // 3. Tìm kiếm mờ (fuzzy search, không dấu)
  foundCategory = categories.find(cat => {
    const catName = normalizeVietnamese(cat.name);
    return catName.includes(normalizedInput) || normalizedInput.includes(catName);
  });

  if (foundCategory) {
    console.log(`✅ Fuzzy match found: ${foundCategory.name}`);
    return foundCategory;
  }

  // 4. Tìm theo tên tour (nếu không tìm thấy category, thử match với tên tour)
  if (global.allToursForLocationMatcher && Array.isArray(global.allToursForLocationMatcher)) {
    const normalizedInput = normalizeVietnamese(locationName.trim());
    // Tìm tour có tên hoặc location chứa từ khóa
    const tourMatch = global.allToursForLocationMatcher.find(tour => {
      const tourName = normalizeVietnamese(tour.name || '');
      const tourLocation = normalizeVietnamese(tour.location || '');
      // Ưu tiên match location trước, nếu có thì lấy category của location đó
      if (tourLocation.includes(normalizedInput) || normalizedInput.includes(tourLocation)) {
        return true;
      }
      // Nếu không, thử match với tên tour
      return tourName.includes(normalizedInput) || normalizedInput.includes(tourName);
    });
    if (tourMatch && tourMatch.cateID && tourMatch.cateID.name) {
      // Nếu location là "dinh doc lap", trả về category Hồ Chí Minh
      if (normalizedInput.includes('dinh doc lap')) {
        const cat = categories.find(cat => normalizeVietnamese(cat.name) === 'ho chi minh');
        if (cat) {
          console.log(`✅ Found category by location "dinh doc lap": ${cat.name}`);
          return cat;
        }
      }
      // Nếu không phải, trả về category của tour
      const cat = categories.find(cat => normalizeVietnamese(cat.name) === normalizeVietnamese(tourMatch.cateID.name));
      if (cat) {
        console.log(`✅ Found category by tour name/location: ${cat.name}`);
        return cat;
      }
    }
  }

  // 4. Nếu không tìm thấy, thử mapping địa điểm nhỏ sang tỉnh/thành
  const normInput = normalizeVietnamese(locationName.trim());
  for (const [smallLoc, province] of Object.entries(smallLocationToProvince)) {
    if (normInput.includes(smallLoc)) {
      const foundProvince = categories.find(cat =>
        normalizeVietnamese(cat.name) === normalizeVietnamese(province)
      );
      if (foundProvince) {
        console.log(`✅ Mapped "${locationName}" → tỉnh "${foundProvince.name}"`);
        return foundProvince;
      }
    }
  }

  console.log(`❌ No location match found for: "${normalizedInput}"`);
  return null;
}

module.exports = {
  normalizeVietnamese,
  findCategoryByName,
};