const Delivery = require('../models/Delivery');
const Rider = require('../models/Rider');

const MAX_DAILY_DELIVERIES_PER_RIDER = 10;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getUtcDayBounds = (dateValue) => {
  const dayStart = new Date(dateValue);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(dateValue);
  dayEnd.setUTCHours(23, 59, 59, 999);
  return { dayStart, dayEnd };
};

const isRiderAtDailyCap = async (riderId, deliveryDate, excludeDeliveryId = null) => {
  const { dayStart, dayEnd } = getUtcDayBounds(deliveryDate);
  const query = {
    rider: riderId,
    deliveryDate: { $gte: dayStart, $lte: dayEnd },
  };
  if (excludeDeliveryId) {
    query._id = { $ne: excludeDeliveryId };
  }
  const existingCount = await Delivery.countDocuments(query);
  return existingCount >= MAX_DAILY_DELIVERIES_PER_RIDER;
};

const buildDeliveredSnapshot = (rider) => ({
  name: rider.name,
  phone: rider.phone,
  vehicle: rider.vehicle,
});

const createDelivery = async (req, res, next) => {
  try {
    const { pickupAddress, dropAddress, deliveryDate, status, rider } = req.body;
    const requestedStatus = status || (rider ? 'assigned' : 'pending');

    if (rider && req.user?.role !== 'dispatcher') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: only a dispatcher can assign a rider',
      });
    }

    if (requestedStatus === 'delivered') {
      return res.status(400).json({
        success: false,
        message: 'A new delivery cannot be created as delivered. Assign it to a rider first.',
      });
    }

    if (requestedStatus === 'assigned' && !rider) {
      return res.status(400).json({
        success: false,
        message: 'Assign a rider when creating a delivery with assigned status',
      });
    }

    let riderDoc = null;
    if (rider) {
      riderDoc = await Rider.findById(rider);
      if (!riderDoc) {
        return res.status(404).json({
          success: false,
          message: 'Rider not found',
        });
      }

      const atCap = await isRiderAtDailyCap(riderDoc._id, deliveryDate);
      if (atCap) {
        return res.status(409).json({
          success: false,
          message: `Rider already has ${MAX_DAILY_DELIVERIES_PER_RIDER} deliveries scheduled on this date`,
        });
      }
    }

    const delivery = await Delivery.create({
      pickupAddress: pickupAddress.trim(),
      dropAddress: dropAddress.trim(),
      deliveryDate,
      status: requestedStatus,
      rider: riderDoc ? riderDoc._id : null,
    });

    if (riderDoc && typeof delivery.populate === 'function') {
      await delivery.populate('rider');
    }

    return res.status(201).json({
      success: true,
      data: delivery,
    });
  } catch (err) {
    return next(err);
  }
};

const getDeliveries = async (req, res, next) => {
  try {
    const { status, search, sort } = req.query;
    const filter = {};

    if (status) {
      filter.status = status;
    }

    if (search && search.trim()) {
      const regex = { $regex: escapeRegex(search.trim()), $options: 'i' };
      filter.$or = [{ pickupAddress: regex }, { dropAddress: regex }];
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'deliveryDate' || sort === '-deliveryDate') {
      sortOption = sort === '-deliveryDate' ? { deliveryDate: -1 } : { deliveryDate: 1 };
    }

    const deliveries = await Delivery.find(filter)
      .populate('rider')
      .sort(sortOption);

    return res.status(200).json({
      success: true,
      count: deliveries.length,
      data: deliveries,
    });
  } catch (err) {
    return next(err);
  }
};

const getDeliveryById = async (req, res, next) => {
  try {
    const delivery = await Delivery.findById(req.params.id).populate('rider');
    if (!delivery) {
      return res.status(404).json({
        success: false,
        message: 'Delivery not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: delivery,
    });
  } catch (err) {
    return next(err);
  }
};

const updateDelivery = async (req, res, next) => {
  try {
    const existing = await Delivery.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Delivery not found',
      });
    }

    // Completed deliveries are permanently locked and cannot be edited or reassigned
    if (existing.status === 'delivered') {
      return res.status(409).json({
        success: false,
        message: 'Delivered orders are locked and cannot be modified or reassigned',
      });
    }

    const updates = {};
    if (req.body.pickupAddress !== undefined) updates.pickupAddress = req.body.pickupAddress.trim();
    if (req.body.dropAddress !== undefined) updates.dropAddress = req.body.dropAddress.trim();
    if (req.body.deliveryDate !== undefined) updates.deliveryDate = req.body.deliveryDate;
    if (req.body.status !== undefined) updates.status = req.body.status;

    const currentRiderId = existing.rider ? String(existing.rider) : null;
    const riderFieldProvided = req.body.rider !== undefined;
    const nextRiderId = riderFieldProvided
      ? (req.body.rider ? String(req.body.rider) : null)
      : currentRiderId;
    const riderChanged = riderFieldProvided && nextRiderId !== currentRiderId;

    if (riderChanged && req.user?.role !== 'dispatcher') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: only a dispatcher can assign or change riders',
      });
    }

    if (riderFieldProvided) {
      updates.rider = req.body.rider || null;
    }

    const nextDate = req.body.deliveryDate !== undefined ? req.body.deliveryDate : existing.deliveryDate;
    const dateChanged =
      req.body.deliveryDate !== undefined &&
      new Date(req.body.deliveryDate).getTime() !== new Date(existing.deliveryDate).getTime();

    let nextStatus = req.body.status !== undefined ? req.body.status : existing.status;
    if (riderChanged && req.body.status === undefined) {
      nextStatus = nextRiderId ? 'assigned' : 'pending';
      updates.status = nextStatus;
    }

    if (nextStatus === 'delivered') {
      if (existing.status !== 'assigned' || !existing.rider || !nextRiderId) {
        return res.status(400).json({
          success: false,
          message: 'Order cannot be claimed as delivered until it has an assigned rider',
        });
      }
    }

    if (nextStatus === 'assigned' && !nextRiderId) {
      return res.status(400).json({
        success: false,
        message: 'Assign a rider before setting status to assigned',
      });
    }

    let riderDoc = null;
    if (nextRiderId && (riderChanged || dateChanged || nextStatus === 'delivered')) {
      riderDoc = await Rider.findById(nextRiderId);
      if (!riderDoc) {
        return res.status(404).json({
          success: false,
          message: 'Rider not found',
        });
      }

      if (riderChanged || dateChanged) {
        const atCap = await isRiderAtDailyCap(riderDoc._id, nextDate, existing._id);
        if (atCap) {
          return res.status(409).json({
            success: false,
            message: `Rider already has ${MAX_DAILY_DELIVERIES_PER_RIDER} deliveries scheduled on this date`,
          });
        }
      }
    }

    if (nextStatus === 'delivered') {
      updates.deliveredBy = buildDeliveredSnapshot(riderDoc);
      updates.deliveredAt = new Date();
    }

    // Atomic guard ensures a concurrent request cannot overwrite a newly delivered order
    const delivery = await Delivery.findOneAndUpdate(
      { _id: existing._id, status: { $ne: 'delivered' } },
      updates,
      { new: true, runValidators: true }
    ).populate('rider');

    if (!delivery) {
      return res.status(409).json({
        success: false,
        message: 'Delivered orders are locked and cannot be modified or reassigned',
      });
    }

    return res.status(200).json({
      success: true,
      data: delivery,
    });
  } catch (err) {
    return next(err);
  }
};

const deleteDelivery = async (req, res, next) => {
  try {
    const existing = await Delivery.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Delivery not found',
      });
    }

    if (existing.status === 'delivered') {
      return res.status(409).json({
        success: false,
        message: 'Delivered orders are locked and cannot be deleted',
      });
    }

    const deleted = await Delivery.findOneAndDelete({
      _id: existing._id,
      status: { $ne: 'delivered' },
    });

    if (!deleted) {
      return res.status(409).json({
        success: false,
        message: 'Delivered orders are locked and cannot be deleted',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Delivery deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/deliveries/:id/assign
 * Dispatcher-only route that assigns a rider to a delivery.
 * Enforces the Limit rule (no reassignment if delivered) and
 * the Data rule (max 10 deliveries per rider per calendar day).
 */
const assignDelivery = async (req, res, next) => {
  try {
    const riderId = req.body.riderId ?? req.body.rider;

    const delivery = await Delivery.findById(req.params.id);
    if (!delivery) {
      return res.status(404).json({
        success: false,
        message: 'Delivery not found',
      });
    }

    // Limit rule: delivered orders cannot be reassigned
    if (delivery.status === 'delivered') {
      return res.status(409).json({
        success: false,
        message: 'Cannot reassign a delivered order',
      });
    }

    const rider = await Rider.findById(riderId);
    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found',
      });
    }

    // Data rule: compare dates by UTC day only (ignore time of day)
    const atCap = await isRiderAtDailyCap(rider._id, delivery.deliveryDate, delivery._id);
    if (atCap) {
      return res.status(409).json({
        success: false,
        message: `Rider already has ${MAX_DAILY_DELIVERIES_PER_RIDER} deliveries scheduled on this date`,
      });
    }

    delivery.rider = rider._id;
    delivery.status = 'assigned';
    await delivery.save();
    await delivery.populate('rider');

    return res.status(200).json({
      success: true,
      message: 'Rider assigned successfully',
      data: delivery,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createDelivery,
  getDeliveries,
  getDeliveryById,
  updateDelivery,
  deleteDelivery,
  assignDelivery,
};
