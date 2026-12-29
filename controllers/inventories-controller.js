const knex = require("knex")(require("../knexfile"));

const inventoryAttr = [
  "id",
  "warehouse_id",
  "item_name",
  "description",
  "category",
  "status",
  "quantity",
];

//fields to select when joining with warehouses
const inventoryWithWarehouseAttr = [
  "inventories.id",
  "warehouses.warehouse_name",
  "inventories.item_name",
  "inventories.description",
  "inventories.category",
  "inventories.status",
  "inventories.quantity",
];

const requiredFields = [
  "warehouse_id",
  "item_name",
  "description",
  "category",
  "status",
  "quantity",
];

// a field is missing when it is undefined, null or an empty string
// (0 is a valid value, e.g. quantity 0 for an out of stock item)
const isMissing = (value) =>
  value === undefined || value === null || String(value).trim() === "";

// returns the first missing required field name, or undefined
const findMissingField = (body) =>
  requiredFields.find((field) => isMissing(body[field]));

// quantity must be a whole number of 0 or more
const parseQuantity = (value) => {
  const quantity = Number(value);
  return Number.isInteger(quantity) && quantity >= 0 ? quantity : null;
};

//get all inventories and return
const index = async (_req, res) => {
  try {
    const data = await knex("inventories")
      .join("warehouses", "warehouses.id", "inventories.warehouse_id")
      .select(inventoryWithWarehouseAttr);
    res.status(200).json(data);
  } catch (err) {
    console.error("Error retrieving inventories:", err);
    res.status(500).json({ message: "Error retrieving inventories" });
  }
};

//get one inventory item based on id and return
const findOne = async (req, res) => {
  try {
    const inventory = await knex("inventories")
      .join("warehouses", "warehouses.id", "inventories.warehouse_id")
      .select(inventoryWithWarehouseAttr)
      .where({ "inventories.id": req.params.id })
      .first();

    if (!inventory) {
      return res.status(404).json({
        error: `Inventory with ID ${req.params.id} not found`,
      });
    }

    res.status(200).json(inventory);
  } catch (error) {
    console.error("Error retrieving inventory:", error);
    res.status(500).json({
      message: `Unable to retrieve inventory with ID ${req.params.id}`,
    });
  }
};

// DELETE an Inventory Item
const remove = async (req, res) => {
  try {
    const rowsDeleted = await knex("inventories")
      .where({ id: req.params.id })
      .delete();
    if (rowsDeleted === 0) {
      // Checking if the inventory item exists
      return res.status(404).json({ message: "Inventory ID not found" });
    }
    // No Content response
    res.sendStatus(204);
  } catch (error) {
    console.error("Error deleting inventory:", error);
    res.status(500).json({ message: "Unable to delete inventory item" });
  }
};

//add a new inventory item
const add = async (req, res) => {
  try {
    //check that all fields are provided
    const missingField = findMissingField(req.body);
    if (missingField) {
      return res.status(400).json({
        message: `invalid input: ${missingField} was null or empty`,
      });
    }

    //check if warehouse exists
    const warehouse = await knex("warehouses").where({
      id: req.body["warehouse_id"],
    });
    if (warehouse.length === 0) {
      return res.status(400).json({
        message: `Warehouse ${req.body["warehouse_id"]} does not exist`,
      });
    }

    //check that quantity is a whole number of 0 or more
    const quantity = parseQuantity(req.body["quantity"]);
    if (quantity === null) {
      return res.status(400).json({
        message: `${req.body["quantity"]} is not a valid quantity, it must be a whole number of 0 or more`,
      });
    }

    const { warehouse_id, item_name, description, category, status } = req.body;

    const newInventory = {
      warehouse_id,
      item_name,
      description,
      category,
      status,
      quantity,
    };

    //add inventory and display the inventory item
    const result = await knex("inventories").insert(newInventory);

    const newInventoryId = result[0];
    const createdInventory = await knex("inventories")
      .select(inventoryAttr)
      .where({ id: newInventoryId })
      .first();

    res.status(201).json(createdInventory);
  } catch (error) {
    console.error("Error creating inventory:", error);
    res.status(500).json({
      message: "Unable to create new inventory item",
    });
  }
};

// PUT/EDIT an Inventory Item
const update = async (req, res) => {
  try {
    // Checking if the inventory item with the specified ID exists
    const existingInventory = await knex("inventories")
      .where({ id: req.params.id })
      .first();
    if (!existingInventory) {
      return res.status(404).json({ message: "Inventory ID not found" });
    }
    // Validating the request body for missing properties
    if (findMissingField(req.body)) {
      return res
        .status(400)
        .json({ message: "Missing properties in the request body" });
    }

    const { warehouse_id, item_name, description, category, status } = req.body;

    // Checking if the warehouse_id value exists in the warehouses table
    const existingWarehouse = await knex("warehouses")
      .where({ id: warehouse_id })
      .first();
    if (!existingWarehouse) {
      return res.status(400).json({
        message:
          "Warehouse is not selected. Please select the warehouse from the dropdown list.",
      });
    }
    // Validating the format of the quantity
    const quantity = parseQuantity(req.body.quantity);
    if (quantity === null) {
      return res.status(400).json({
        message: "Quantity must be a whole number of 0 or more",
      });
    }
    // Updating the inventory item in the database
    await knex("inventories").where({ id: req.params.id }).update({
      warehouse_id,
      item_name,
      description,
      category,
      status,
      quantity,
    });
    // Retrieving the updated inventory item from the database
    const updatedInventory = await knex("inventories")
      .where({ id: req.params.id })
      .select(inventoryAttr)
      .first();
    // Returning the updated inventory item in the response
    res.status(200).json(updatedInventory);
  } catch (error) {
    // Handling errors
    console.error("Error updating inventory:", error);
    res.status(500).json({ message: "Unable to update inventory item" });
  }
};

module.exports = {
  index,
  findOne,
  update,
  remove,
  add,
};
