const mongoose = require('mongoose');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = ['dispatcher', 'rider'];
const VALID_STATUSES = ['pending', 'assigned', 'delivered'];

const isNonEmptyString = (val) => typeof val === 'string' && val.trim().length > 0;

const isValidDate = (val) => {
  if (!val) return false;
  const parsed = new Date(val);
  return !Number.isNaN(parsed.getTime());
};

const sendValidationErrors = (res, errors) =>
  res.status(400).json({
    success: false,
    message: errors[0],
    errors,
  });

const validateObjectId = (paramName = 'id') => (req, res, next) => {
  const value = req.params[paramName];
  if (!mongoose.Types.ObjectId.isValid(value)) {
    return sendValidationErrors(res, [`Invalid ${paramName} format`]);
  }
  return next();
};

const validateRegister = (req, res, next) => {
  const { name, email, password, role, rolePasskey } = req.body || {};
  const errors = [];

  if (!isNonEmptyString(name)) {
    errors.push('Name is required');
  }
  if (!isNonEmptyString(email) || !EMAIL_REGEX.test(email.trim())) {
    errors.push('A valid email address is required');
  }
  if (typeof password !== 'string' || password.length < 6) {
    errors.push('Password must be at least 6 characters long');
  }
  if (role !== undefined && !VALID_ROLES.includes(role)) {
    errors.push('Role must be either dispatcher or rider');
  }
  if (!isNonEmptyString(rolePasskey)) {
    errors.push('Role passkey is required to create an account');
  }

  if (errors.length > 0) {
    return sendValidationErrors(res, errors);
  }
  return next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body || {};
  const errors = [];

  if (!isNonEmptyString(email) || !EMAIL_REGEX.test(email.trim())) {
    errors.push('A valid email address is required');
  }
  if (!isNonEmptyString(password)) {
    errors.push('Password is required');
  }

  if (errors.length > 0) {
    return sendValidationErrors(res, errors);
  }
  return next();
};

const validateRider = (isUpdate = false) => (req, res, next) => {
  const { name, phone, vehicle } = req.body || {};
  const errors = [];

  if (!isUpdate) {
    if (!isNonEmptyString(name)) errors.push('Rider name is required');
    if (!isNonEmptyString(phone)) errors.push('Phone number is required');
    if (!isNonEmptyString(vehicle)) errors.push('Vehicle is required');
  } else {
    if (name !== undefined && !isNonEmptyString(name)) {
      errors.push('Rider name cannot be empty');
    }
    if (phone !== undefined && !isNonEmptyString(phone)) {
      errors.push('Phone number cannot be empty');
    }
    if (vehicle !== undefined && !isNonEmptyString(vehicle)) {
      errors.push('Vehicle cannot be empty');
    }
    if (name === undefined && phone === undefined && vehicle === undefined) {
      errors.push('At least one field (name, phone, vehicle) must be provided');
    }
  }

  if (errors.length > 0) {
    return sendValidationErrors(res, errors);
  }
  return next();
};

const validateDelivery = (isUpdate = false) => (req, res, next) => {
  const { pickupAddress, dropAddress, deliveryDate, status, rider } = req.body || {};
  const errors = [];

  if (!isUpdate) {
    if (!isNonEmptyString(pickupAddress)) errors.push('Pickup address is required');
    if (!isNonEmptyString(dropAddress)) errors.push('Drop address is required');
    if (!isValidDate(deliveryDate)) errors.push('A valid deliveryDate is required');
  } else {
    if (pickupAddress !== undefined && !isNonEmptyString(pickupAddress)) {
      errors.push('Pickup address cannot be empty');
    }
    if (dropAddress !== undefined && !isNonEmptyString(dropAddress)) {
      errors.push('Drop address cannot be empty');
    }
    if (deliveryDate !== undefined && !isValidDate(deliveryDate)) {
      errors.push('deliveryDate must be a valid date');
    }
    if (
      pickupAddress === undefined &&
      dropAddress === undefined &&
      deliveryDate === undefined &&
      status === undefined &&
      rider === undefined
    ) {
      errors.push('At least one delivery field must be provided for update');
    }
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    errors.push('Status must be pending, assigned, or delivered');
  }
  if (rider !== undefined && rider !== null && !mongoose.Types.ObjectId.isValid(rider)) {
    errors.push('Invalid rider ID format');
  }

  if (errors.length > 0) {
    return sendValidationErrors(res, errors);
  }
  return next();
};

const validateAssign = (req, res, next) => {
  const riderId = req.body?.riderId ?? req.body?.rider;
  if (!riderId || !mongoose.Types.ObjectId.isValid(riderId)) {
    return sendValidationErrors(res, ['A valid riderId is required']);
  }
  return next();
};

module.exports = {
  validateObjectId,
  validateRegister,
  validateLogin,
  validateRider,
  validateDelivery,
  validateAssign,
};
