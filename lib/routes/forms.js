const { getDb } = require('../db');
const { sendJson, readBody, methodNotAllowed, safeError } = require('../http');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanText(value, maxLength) {
  return String(value == null ? '' : value).trim().slice(0, maxLength);
}

function validateSubmission(type, values) {
  if (type === 'membership') {
    const interests = Array.isArray(values.interests) ? values.interests.map((value) => cleanText(value, 30)) : [];
    const allowedInterests = ['technology', 'science', 'fiction', 'selfhelp'];
    const valid = /^[A-Za-z]+(?: [A-Za-z]+)+$/.test(cleanText(values.fullName, 60))
      && EMAIL_PATTERN.test(cleanText(values.email, 254))
      && /^03\d{2}-\d{7}$/.test(cleanText(values.phone, 20))
      && Number.isInteger(Number(values.age)) && Number(values.age) >= 10 && Number(values.age) <= 100
      && ['student', 'standard', 'premium'].includes(values.plan)
      && ['print', 'ebook', 'audio'].includes(values.format)
      && interests.length > 0 && interests.every((value) => allowedInterests.includes(value))
      && values.terms === true;
    if (!valid) return { error: 'Membership form data is invalid. Please review all required fields.' };
    return { values: {
      fullName: cleanText(values.fullName, 60), email: cleanText(values.email, 254).toLowerCase(),
      phone: cleanText(values.phone, 20), age: Number(values.age), plan: values.plan,
      format: values.format, interests, terms: true
    } };
  }

  if (type === 'request') {
    const isbn = cleanText(values.isbn, 30).replace(/[-\s]/g, '').toUpperCase();
    const valid = cleanText(values.studentName, 60).length >= 2
      && /^BSE-\d{4}$/i.test(cleanText(values.studentId, 20))
      && EMAIL_PATTERN.test(cleanText(values.email, 254))
      && cleanText(values.bookTitle, 160).length >= 2
      && /^(\d{9}[\dX]|\d{13})$/.test(isbn)
      && Number.isInteger(Number(values.copies)) && Number(values.copies) >= 1 && Number(values.copies) <= 5
      && ['technology', 'science', 'fiction', 'history'].includes(values.category)
      && ['low', 'normal', 'high'].includes(values.urgency);
    if (!valid) return { error: 'Book request data is invalid. Please review all required fields.' };
    return { values: {
      studentName: cleanText(values.studentName, 60), studentId: cleanText(values.studentId, 20).toUpperCase(),
      email: cleanText(values.email, 254).toLowerCase(), bookTitle: cleanText(values.bookTitle, 160),
      isbn, copies: Number(values.copies), category: values.category, urgency: values.urgency
    } };
  }

  if (type === 'review') {
    const valid = /^[a-zA-Z0-9_]{4,15}$/.test(cleanText(values.username, 15))
      && EMAIL_PATTERN.test(cleanText(values.email, 254))
      && ['ddia', 'cleancode', 'habits', 'cosmos', 'dune', 'thinking'].includes(values.book)
      && Number.isInteger(Number(values.rating)) && Number(values.rating) >= 1 && Number(values.rating) <= 5
      && ['yes', 'maybe', 'no'].includes(values.recommend)
      && cleanText(values.comment, 200).length >= 20
      && typeof values.spoilers === 'boolean';
    if (!valid) return { error: 'Book review data is invalid. Please review all required fields.' };
    return { values: {
      username: cleanText(values.username, 15), email: cleanText(values.email, 254).toLowerCase(),
      book: values.book, rating: Number(values.rating), recommend: values.recommend,
      comment: cleanText(values.comment, 200), spoilers: values.spoilers
    } };
  }

  return { error: 'Choose a valid form type.' };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  try {
    const body = readBody(req);
    const type = String(body.type || '').toLowerCase();
    const validation = validateSubmission(type, body.values || {});
    if (validation.error) return sendJson(res, 400, { error: validation.error });

    const db = await getDb();
    const result = await db.collection('form_submissions').insertOne({
      type,
      values: validation.values,
      createdAt: new Date()
    });
    return sendJson(res, 201, { message: 'Your form was validated and saved successfully.', submissionId: result.insertedId.toString() });
  } catch (error) {
    return safeError(res, error);
  }
};
