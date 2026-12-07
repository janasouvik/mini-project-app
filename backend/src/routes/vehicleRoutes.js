const express = require('express');
const vehicleController = require('../controllers/vehicleController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createVehicleSchema, updateVehicleSchema } = require('../validators/customerValidators');

const router = express.Router();

router.use(authenticate, authorizeRoles('customer'));

router.post('/', validate(createVehicleSchema), vehicleController.createVehicle);
router.get('/', vehicleController.listVehicles);
router.get('/:id', vehicleController.getVehicle);
router.patch('/:id', validate(updateVehicleSchema), vehicleController.updateVehicle);
router.delete('/:id', vehicleController.deleteVehicle);

module.exports = router;
