// controllers/vnpay.controller.js
const crypto = require('crypto');
const qs = require('qs');
const moment = require('moment');
const cart = require('../models/Cart');

const { VNPay, ignoreLogger, ProductCode, VnpLocale, dateFormat } = require('vnpay');

// Cấu hình VNPay sandbox
const VNPayConfig = {
    vnp_TmnCode: process.env.VNP_TMNCODE, // Mã website
    vnp_HashSecret: process.env.VNP_HASHSECRET, // Secret key
    vnp_Url: process.env.VNP_URL, // Ví dụ: https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
    vnp_ReturnUrl: process.env.VNP_RETURNURL, // URL callback FE
};

function generatePayID() {
    // Tạo ID thanh toán bao gồm cả giây để tránh trùng lặp
    const now = new Date();
    const timestamp = now.getTime();
    const seconds = now.getSeconds().toString().padStart(2, '0');
    const milliseconds = now.getMilliseconds().toString().padStart(3, '0');
    return `PAY${timestamp}${seconds}${milliseconds}`;
}

// Sắp xếp key alphabet
function sortObject(obj) {
    return Object.keys(obj)
        .sort()
        .reduce((acc, key) => {
            acc[key] = obj[key];
            return acc;
        }, {});
}

// Tạo URL thanh toán VNPay chuẩn
const createPayment = async (req, res) => {
    try {
        let { orderId, amount, bankCode, idCart } = req.body;
        console.log('123123', idCart);

        if (!orderId || !amount || amount <= 0) {
            return res.status(400).json({ message: 'Thiếu orderId hoặc amount > 0' });
        }

        const vnpay = new VNPay({
            tmnCode: 'DH2F13SW',
            secureSecret: '7VJPG70RGPOWFO47VSBT29WPDYND0EJG',
            vnpayHost: 'https://sandbox.vnpayment.vn',
            testMode: true, // tùy chọn
            hashAlgorithm: 'SHA512', // tùy chọn
            loggerFn: ignoreLogger, // tùy chọn
        });
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const vnpayResponse = await vnpay.buildPaymentUrl({
            vnp_Amount: amount, //
            vnp_IpAddr: '127.0.0.1', //
            vnp_TxnRef: `Thanh toan don hang ${idCart} + ${generatePayID()}`, // Sử dụng paymentId thay vì singlePaymentId
            vnp_OrderInfo: `Thanh toan don hang ${idCart}`,
            vnp_OrderType: ProductCode.Other,
            vnp_ReturnUrl: `http://localhost:5000/api/vnpay/check-payment`, //
            vnp_Locale: VnpLocale.VN, // 'vn' hoặc 'en'
            vnp_CreateDate: dateFormat(new Date()), // tùy chọn, mặc định là hiện tại
            vnp_ExpireDate: dateFormat(tomorrow), // tùy chọn
        });

        return res.json({ vnpayResponse });

    } catch (err) {
        console.error('VNPay createPayment error:', err);
        return res.status(500).json({ message: 'VNPay createPayment error' });
    }
};

// Callback VNPay
const checkPayment = async (req, res) => {
    try {
        console.log(req.query);
        const idCart = req.query.vnp_OrderInfo.split(' ')[4];

        await cart.findByIdAndDelete(idCart);

        return res.redirect(`${process.env.CLIENT_URL}/payment-result`);

        //// data vnpay tra ve

        // let vnp_Params = { ...req.query };
        // const secureHash = vnp_Params.vnp_SecureHash;

        // delete vnp_Params.vnp_SecureHash;
        // delete vnp_Params.vnp_SecureHashType;

        // const sortedParams = sortObject(vnp_Params);
        // const signData = qs.stringify(sortedParams, { encode: false });
        // const vnp_SecureHashCheck = crypto
        //     .createHmac('sha512', VNPayConfig.vnp_HashSecret)
        //     .update(signData)
        //     .digest('hex');

        // if (secureHash === vnp_SecureHashCheck) {
        //     const success = sortedParams.vnp_ResponseCode === '00';
        //     return res.json({ success, data: sortedParams });
        // } else {
        //     return res.status(400).json({ success: false, message: 'Sai chữ ký VNPay' });
        // }
    } catch (err) {
        console.error(err);
        return res.status(500).json({ success: false, message: 'Server error' });
    }
};

module.exports = { createPayment, checkPayment };
