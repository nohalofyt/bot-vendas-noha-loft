const QRCode = require('qrcode');

/**
 * @param {string} data
 * @param {string} imagePath
 */

class qrGenerator {
    constructor(
        {
            imagePath = null,
        } = {}
    ) {
        this.imagePath = imagePath
    }

    generate = async function (data) {
        try {
            if (!data || typeof data !== 'string') {
                throw new Error('Conteúdo do QR Code inválido.');
            }

            const buffer = await QRCode.toBuffer(data, {
                type: 'png',
                width: 512,
                margin: 2,
                errorCorrectionLevel: 'M',
                color: {
                    dark: '#000000',
                    light: '#ffffff',
                },
            });

            return {
                status: 'success',
                response: buffer.toString('base64'),
            };
        } catch (error) {
            return {
                status: 'error',
                response: error,
            };
        }
    }
}

module.exports.qrGenerator = qrGenerator;
