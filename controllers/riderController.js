const Rider = require('../models/Rider');
const Delivery = require('../models/Delivery');

const createRider = async (req, res, next) => {
  try {
    const { name, phone, vehicle } = req.body;
    const rider = await Rider.create({
      name: name.trim(),
      phone: phone.trim(),
      vehicle: vehicle.trim(),
    });

    return res.status(201).json({
      success: true,
      data: rider,
    });
  } catch (err) {
    return next(err);
  }
};

const getRiders = async (req, res, next) => {
  try {
    const riders = await Rider.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: riders.length,
      data: riders,
    });
  } catch (err) {
    return next(err);
  }
};

const getRiderById = async (req, res, next) => {
  try {
    const rider = await Rider.findById(req.params.id);
    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: rider,
    });
  } catch (err) {
    return next(err);
  }
};

const updateRider = async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name.trim();
    if (req.body.phone !== undefined) updates.phone = req.body.phone.trim();
    if (req.body.vehicle !== undefined) updates.vehicle = req.body.vehicle.trim();

    const rider = await Rider.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: rider,
    });
  } catch (err) {
    return next(err);
  }
};

const deleteRider = async (req, res, next) => {
  try {
    const hasDeliveredOrders = await Delivery.exists({
      rider: req.params.id,
      status: 'delivered',
    });
    if (hasDeliveredOrders) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete a rider who has completed deliveries',
      });
    }

    const rider = await Rider.findByIdAndDelete(req.params.id);
    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Rider deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createRider,
  getRiders,
  getRiderById,
  updateRider,
  deleteRider,
};
