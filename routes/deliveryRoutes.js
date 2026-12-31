const express = require('express');
const auth = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const {
  validateObjectId,
  validateDelivery,
  validateAssign,
} = require('../middleware/validate');
const {
  createDelivery,
  getDeliveries,
  getDeliveryById,
  updateDelivery,
  deleteDelivery,
  assignDelivery,
} = require('../controllers/deliveryController');

const router = express.Router();

router.use(auth);

router.route('/')
  .get(getDeliveries)
  .post(validateDelivery(false), createDelivery);

router.route('/:id')
  .get(validateObjectId('id'), getDeliveryById)
  .put(validateObjectId('id'), validateDelivery(true), updateDelivery)
  .delete(validateObjectId('id'), deleteDelivery);

router.patch(
  '/:id/assign',
  authorize('dispatcher'),
  validateObjectId('id'),
  validateAssign,
  assignDelivery
);

module.exports = router;
