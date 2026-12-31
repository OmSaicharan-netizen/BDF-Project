const mongoose = require('mongoose');

const deliverySchema = new mongoose.Schema(
  {
    pickupAddress: {
      type: String,
      required: [true, 'Pickup address is required'],
      trim: true,
    },
    dropAddress: {
      type: String,
      required: [true, 'Drop address is required'],
      trim: true,
    },
    deliveryDate: {
      type: Date,
      required: [true, 'Delivery date is required'],
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'assigned', 'delivered'],
        message: 'Status must be pending, assigned, or delivered',
      },
      default: 'pending',
    },
    rider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Rider',
      default: null,
    },
    deliveredBy: {
      type: new mongoose.Schema(
        {
          name: { type: String, trim: true },
          phone: { type: String, trim: true },
          vehicle: { type: String, trim: true },
        },
        { _id: false }
      ),
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Delivery', deliverySchema);
