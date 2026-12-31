const mongoose = require('mongoose');

const riderSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Rider name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    vehicle: {
      type: String,
      required: [true, 'Vehicle is required'],
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Rider', riderSchema);
