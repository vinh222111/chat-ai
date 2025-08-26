/**
 * Format thông tin tour để hiển thị
 * @param {Object} tour - Tour object từ API
 * @returns {Object} - Formatted tour object
 */
function formatTourInfo(tour) {
  return {
    id: tour._id || tour.id,
    name: tour.name || 'Tên tour không xác định',
    price: tour.price_adult != null
      ? `${parseInt(tour.price_adult).toLocaleString('vi-VN')}đ`
      : (tour.price != null ? `${parseInt(tour.price).toLocaleString('vi-VN')}đ` : 'Liên hệ'),
    priceChild: tour.price_child != null
      ? `${parseInt(tour.price_child).toLocaleString('vi-VN')}đ`
      : null,
    image: Array.isArray(tour.image) && tour.image.length > 0
      ? tour.image[0]
      : (typeof tour.image === 'string' ? tour.image : ''),
    images: Array.isArray(tour.image) ? tour.image : (tour.image ? [tour.image] : []),
    rating: tour.rating != null ? tour.rating : 4.5,
    maxTickets: tour.max_tickets_per_day || 'Không giới hạn',
    description: tour.description || '',
    descriptionText: cleanHtmlDescription(tour.description || ''), // FE dùng trường này
    location: tour.location || (tour.cateID?.name || ''),
    openingTime: tour.opening_time || '',
    closingTime: tour.closing_time || '',
    status: tour.status || 'active',
    categoryInfo: tour.cateID || null,
    supplierId: tour.supplier_id || null,
    createdAt: tour.created_at || null
  };
}

/**
 * Format danh sách tours thành text để hiển thị trong chat
 * @param {Array} tours - Mảng các tour đã format
 * @param {string} categoryName - Tên category
 * @returns {string} - Formatted text
 */
function formatToursListText(tours, categoryName) {
  let reply = `Tìm thấy ${tours.length} tour tại ${categoryName}:\n\n`;
   
  tours.forEach((tour, index) => {
    
    if (tour.image) { reply += ` 📸 Hình ảnh: ${tour.image}\n`;}
    reply += `**${index + 1}. ${tour.name}**\n`;
    reply += ` Đánh giá: ${tour.rating}/5\n`;
     reply += ` Giá người lớn: ${tour.price}\n`;
  
    reply += `\n`;
  });
  
  return reply;
}

/**
 * Format thông tin user tours và bookings
 * @param {Array} tours - User tours
 * @param {Array} bookings - User bookings
 * @returns {string} - Formatted text
 */
function formatUserDataText(tours, bookings) {
  let reply = "📋 **Thông tin của bạn:**\n\n";
  
  if (tours.length > 0) {
    reply += `🎯 **${tours.length} Tour đã lưu:**\n`;
    tours.slice(0, 5).forEach((tour, i) => {
      reply += `${i + 1}. ${tour.name || tour.tourName} - ${tour.price || 'Liên hệ'}\n`;
    });
    if (tours.length > 5) reply += `... và ${tours.length - 5} tour khác\n`;
  }

  if (bookings.length > 0) {
    reply += `\n📅 **${bookings.length} Booking:**\n`;
    bookings.slice(0, 5).forEach((booking, i) => {
      reply += `${i + 1}. ${booking.tourName || booking.name} - ${booking.status || 'Đang xử lý'}\n`;
    });
    if (bookings.length > 5) reply += `... và ${bookings.length - 5} booking khác\n`;
  }
  
  return reply;
}

/**
 * Clean HTML description để hiển thị trong chat
 * @param {string} htmlText - HTML text
 * @returns {string} - Plain text
 */
function cleanHtmlDescription(htmlText) {
  if (!htmlText) return '';
  
  return htmlText
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/&nbsp;/g, ' ') // Replace &nbsp; with space
    .replace(/&amp;/g, '&') // Replace &amp; with &
    .replace(/&lt;/g, '<')  // Replace &lt; with <
    .replace(/&gt;/g, '>')  // Replace &gt; with >
    .replace(/\s+/g, ' ')   // Replace multiple spaces with single space
    .trim()
    .substring(0, 200) + (htmlText.length > 200 ? '...' : ''); // Limit to 200 chars
}

/**
 * Format time string
 * @param {string} timeString - Time string (HH:MM)
 * @returns {string} - Formatted time
 */
function formatTime(timeString) {
  if (!timeString) return '';
  
  // Ensure format is HH:MM
  const timeParts = timeString.split(':');
  if (timeParts.length >= 2) {
    const hours = timeParts[0].padStart(2, '0');
    const minutes = timeParts[1].padStart(2, '0');
    return `${hours}:${minutes}`;
  }
  
  return timeString;
}

/**
 * Format currency number
 * @param {number} amount - Amount number
 * @returns {string} - Formatted currency
 */
function formatCurrency(amount) {
  if (!amount || isNaN(amount)) return 'Liên hệ';
  
  return `${parseInt(amount).toLocaleString('vi-VN')}đ`;
}

module.exports = {
  formatTourInfo,
  formatToursListText,
  formatUserDataText,
  cleanHtmlDescription,
  formatTime,
  formatCurrency
};