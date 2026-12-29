const knex = require("knex")(require("../knexfile"));

//fields to select for warehouse
const warehouseAttr = [
  "id",
  "warehouse_name",
  "address",
  "city",
  "country",
  "contact_name",
  "contact_position",
  "contact_phone",
  "contact_email",
];

//fields a client must send and is allowed to set (never id, created_at or updated_at)
const writableFields = warehouseAttr.filter((field) => field !== "id");

const validPhoneNumberRegex =
  /^[\+]?[0-9]*\ *[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/;
const validEmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

//returns an error message if the input is invalid, otherwise null
const validateWarehouse = (body) => {
  for (const field of writableFields) {
    if (!body[field]) {
      return `invalid input: ${field} was null or empty`;
    }
  }
  if (!validPhoneNumberRegex.test(body.contact_phone)) {
    return `invalid input - contact_phone: '${body.contact_phone}' is formatted incorrectly, please use '+<intl-code> (<area-code>) abc-wxyz' format`;
  }
  if (!validEmailRegex.test(body.contact_email)) {
    return `invalid input - contact_email: '${body.contact_email}' is formatted incorrectly, please use '<example-email>@<example-domain>.<example-suffix>' format`;
  }
  return null;
};

//keep only the allowed fields, so extra keys such as id can't reach the query
const pickWarehouseFields = (body) =>
  Object.fromEntries(writableFields.map((field) => [field, body[field]]));

//get list of warehouses
const index = async (_req, res) => {
  try {
    const data = await knex("warehouses").select(warehouseAttr);
    res.status(200).json(data);
  } catch (err) {
    console.error("Error retrieving warehouses:", err);
    res.status(500).json({ message: "Error retrieving warehouses" });
  }
};

//get one warehouse
const findOne = async (req, res) => {
  try {
    const warehouse = await knex("warehouses")
      .where({ id: req.params.id })
      .select(warehouseAttr)
      .first();
    if (!warehouse) {
      return res.status(404).json({ error: "Warehouse not found" });
    }

    res.status(200).json(warehouse);
  } catch (err) {
    console.error("Error retrieving warehouse:", err);
    res.status(500).json({ message: "Error retrieving warehouse" });
  }
};

//update one warehouse with new input data
const update = async (req, res) => {
  try {
    const validationError = validateWarehouse(req.body);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const rowsUpdated = await knex("warehouses")
      .where({ id: req.params.id })
      .update(pickWarehouseFields(req.body));

    if (rowsUpdated === 0) {
      return res.status(404).json({
        message: `warehouse with ID ${req.params.id} not found`,
      });
    }

    const updatedwarehouse = await knex("warehouses")
      .where({
        id: req.params.id,
      })
      .select(warehouseAttr)
      .first();

    res.json(updatedwarehouse);
  } catch (error) {
    console.error("Error updating warehouse:", error);
    res.status(500).json({
      message: `Unable to update warehouse with ID ${req.params.id}`,
    });
  }
};

const inventories = async (req, res) => {
  try {
    // Check if the warehouse ID exists
    const warehouse = await knex("warehouses")
      .where({ id: req.params.id })
      .select(warehouseAttr)
      .first();

    if (!warehouse) {
      // If warehouse doesn't exist, return 404 response
      return res
        .status(404)
        .json({ message: `Warehouse with ID: ${req.params.id} not found` });
    }

    // Warehouse exists, proceed to fetch inventories
    const inventories = await knex("warehouses")
      .join("inventories", "inventories.warehouse_id", "warehouses.id")
      .where({ warehouse_id: req.params.id })
      .select(
        "inventories.id",
        "inventories.item_name",
        "inventories.category",
        "inventories.status",
        "inventories.quantity"
      );

    res.json(inventories);
  } catch (error) {
    console.error("Error retrieving warehouse inventories:", error);
    res.status(500).json({
      message: `Unable to retrieve inventories for warehouse with ID ${req.params.id}`,
    });
  }
};

//delete warehouse 
const remove = async (req, res) => {
  try {
    const rowsDeleted = await knex("warehouses")
      .where({ id: req.params.id })
      .delete();

    if (rowsDeleted === 0) {
      return res
        .status(404)
        .json({ message: `warehouses with ID ${req.params.id} not found` });
    }

    // No Content response
    res.sendStatus(204);
  } catch (error) {
    console.error("Error deleting warehouse:", error);
    res.status(500).json({
      message: "Unable to delete warehouse",
    });
  }
};

//add a new warehouse 
const add = async (req, res) => {
  try {
    const validationError = validateWarehouse(req.body);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const result = await knex("warehouses").insert(pickWarehouseFields(req.body));

    const newWarehousesId = result[0];
    const createdwarehouse = await knex("warehouses")
      .where({ id: newWarehousesId })
      .select(warehouseAttr)
      .first();

    res.status(201).json(createdwarehouse);
  } catch (error) {
    console.error("Error creating warehouse:", error);
    res.status(500).json({
      message: "Unable to create new warehouse",
    });
  }
};

module.exports = {
  index,
  findOne,
  update,
  inventories,
  remove,
  add,
};
