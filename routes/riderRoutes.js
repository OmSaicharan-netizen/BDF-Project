const express = require('express');
const auth = require('../middleware/authMiddleware');
const { validateObjectId, validateRider } = require('../middleware/validate');
const {
  createRider,
  getRiders,
  getRiderById,
  updateRider,
  deleteRider,
} = require('../controllers/riderController');

const router = express.Router();

router.use(auth);

router.route('/')
  .get(getRiders)
  .post(validateRider(false), createRider);

router.route('/:id')
  .get(validateObjectId('id'), getRiderById)
  .put(validateObjectId('id'), validateRider(true), updateRider)
  .delete(validateObjectId('id'), deleteRider);

module.exports = router;
