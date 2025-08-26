const express = require('express');
const router = express.Router();
const { processChatVoucherRequest, saveUserVoucher } = require('../services/voucherService');

// Route xử lý chat voucher
router.post('/chat', async (req, res) => {
  try {
    const { message, userId } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({
        error: 'Message is required and must be a string'
      });
    }

    // Xử lý voucher request
    const voucherResponse = await processChatVoucherRequest(message, userId);
    if (voucherResponse) {
      return res.json({
        reply: voucherResponse.reply,
        vouchers: voucherResponse.vouchers,
        type: 'voucher_response'
      });
    }

    // Nếu không phải voucher, trả về mặc định
    return res.json({
      reply: 'Không phải yêu cầu về voucher. Bạn có thể hỏi về mã giảm giá, ưu đãi, hoặc voucher.'
    });
  } catch (error) {
    console.error('❌ Chat voucher error:', error);
    res.status(500).json({
      reply: 'Xin lỗi, đã có lỗi xảy ra. Vui lòng thử lại sau.',
      error: error.message
    });
  }
});

// Route lưu voucher cho user
router.post('/save-voucher', async (req, res) => {
  try {
    const { userId, voucherId } = req.body;
    if (!userId || !voucherId) {
      return res.status(400).json({
        error: 'UserId and voucherId are required'
      });
    }
    const result = await saveUserVoucher(userId, voucherId);
    res.json({
      success: true,
      message: 'Voucher đã được lưu thành công',
      data: result
    });
  } catch (error) {
    console.error('❌ Save voucher error:', error);
    res.status(500).json({
      error: 'Không thể lưu voucher. Vui lòng thử lại.'
    });
  }
});

module.exports = router;
