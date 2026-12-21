import FormData from 'form-data';
import pythonApi from './pythonApi.js';

export const extractText = async (file, token, mode = 'auto') => {
    const formData = new FormData();
    formData.append('image', file.buffer, {
        filename: file.originalname || 'image',
        contentType: file.mimetype
    });
    formData.append('mode', mode);

    const response = await pythonApi.post('/api/ocr/extract', formData, {
        headers: {
            ...formData.getHeaders(),
            Authorization: `Bearer ${token}`
        }
    });
    return response.data;
};
