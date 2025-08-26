const { mainAPI } = require('../config/api');

/**
 * Lấy thông tin tours và bookings của user
 * @param {string} userId - ID của user
 * @returns {Object} - Object chứa tours và bookings
 */
async function getUserToursAndBookings(userId) {
  try {
    console.log(`👤 Fetching user data for ID: ${userId}`);
    
    const [toursRes, bookingsRes] = await Promise.all([
      mainAPI.get(`/api/user/tours/${userId}`).catch(() => ({ data: [] })),
      mainAPI.get(`/api/user/bookings/${userId}`).catch(() => ({ data: [] }))
    ]);

    const tours = toursRes.data || [];
    const bookings = bookingsRes.data || [];

    console.log(`✅ User data: ${tours.length} tours, ${bookings.length} bookings`);

    return {
      tours,
      bookings
    };
  } catch (error) {
    console.error(`❌ Error fetching user data for ${userId}:`, error.message);
    return { tours: [], bookings: [] };
  }
}

/**
 * Lấy thông tin profile user
 * @param {string} userId - ID của user
 * @returns {Object|null} - User profile hoặc null
 */
async function getUserProfile(userId) {
  try {
    console.log(`👤 Fetching user profile for ID: ${userId}`);
    // Endpoint trả về đầy đủ thông tin: tên, họ, email, sdt, địa chỉ, ...
    const response = await mainAPI.get(`/api/user/profile/${userId}`);
    if (response.data) {
      // Log toàn bộ dữ liệu để kiểm tra
      console.log(`✅ Found user profile:`, response.data);
      return response.data;
    }
    return null;
  } catch (error) {
    // Nếu lỗi 404, trả về null thay vì log lỗi lớn
    if (error.response && error.response.status === 404) {
      console.warn(`⚠️ Không tìm thấy profile cho userId: ${userId}`);
      return null;
    }
    console.error(`❌ Error fetching user profile ${userId}:`, error.message);
    return null;
  }
}

/**
 * Lấy lịch sử booking của user
 * @param {string} userId - ID của user
 * @param {number} limit - Giới hạn số kết quả
 * @returns {Array} - Mảng booking history
 */
async function getUserBookingHistory(userId, limit = 20) {
  try {
    console.log(`👤 Fetching booking history for user: ${userId}`);
    
    const response = await mainAPI.get(`/api/user/${userId}/bookings`, {
      params: { limit }
    });
    
    const bookings = response.data || [];
    console.log(`✅ Found ${bookings.length} bookings for user ${userId}`);
    
    return bookings;
  } catch (error) {
    console.error(`❌ Error fetching booking history for ${userId}:`, error.message);
    return [];
  }
}

/**
 * Lấy tours yêu thích của user
 * @param {string} userId - ID của user
 * @returns {Array} - Mảng favorite tours
 */
async function getUserFavoriteTours(userId) {
  try {
    console.log(`👤 Fetching favorite tours for user: ${userId}`);
    
    const response = await mainAPI.get(`/api/user/${userId}/favorites`);
    
    const favoriteTours = response.data || [];
    console.log(`✅ Found ${favoriteTours.length} favorite tours for user ${userId}`);
    
    return favoriteTours;
  } catch (error) {
    console.error(`❌ Error fetching favorite tours for ${userId}:`, error.message);
    return [];
  }
}

/**
 * Cập nhật thông tin user
 * @param {string} userId - ID của user
 * @param {Object} updateData - Dữ liệu cần cập nhật
 * @returns {Object|null} - Updated user data hoặc null
 */
async function updateUserProfile(userId, updateData) {
  try {
    console.log(`👤 Updating profile for user: ${userId}`);
    
    const response = await mainAPI.put(`/api/user/profile/${userId}`, updateData);
    
    if (response.data) {
      console.log(`✅ Updated user profile: ${userId}`);
      return response.data;
    }
    
    return null;
  } catch (error) {
    console.error(`❌ Error updating user profile ${userId}:`, error.message);
    return null;
  }
}

/**
 * Kiểm tra trạng thái user (đã đăng nhập, verified, etc.)
 * @param {string} userId - ID của user
 * @returns {Object} - User status info
 */
async function getUserStatus(userId) {
  try {
    console.log(`👤 Checking status for user: ${userId}`);
    
    const response = await mainAPI.get(`/api/user/status/${userId}`);
    
    const status = response.data || {
      isLoggedIn: false,
      isVerified: false,
      accountType: 'guest'
    };
    
    console.log(`✅ User status:`, status);
    return status;
  } catch (error) {
    console.error(`❌ Error checking user status ${userId}:`, error.message);
    return {
      isLoggedIn: false,
      isVerified: false,
      accountType: 'guest',
      error: error.message
    };
  }
}

module.exports = {
  getUserToursAndBookings,
  getUserProfile,
  getUserBookingHistory,
  getUserFavoriteTours,
  updateUserProfile,
  getUserStatus
};