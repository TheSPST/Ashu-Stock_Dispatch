import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define db file path (default to root-level data/inventory.db)
const dbPath = process.env.DB_PATH || path.resolve(__dirname, '../../data/inventory.db');

export async function getDbConnection(): Promise<Database> {
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  return open({
    filename: dbPath,
    driver: sqlite3.Database,
  });
}

export async function initDatabase() {
  const db = await getDbConnection();

  // Enable foreign keys
  await db.run('PRAGMA foreign_keys = ON');

  // Create stock_items table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS stock_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT UNIQUE NOT NULL,
      hsn_code TEXT NOT NULL,
      gst_rate REAL NOT NULL,
      quantity REAL NOT NULL DEFAULT 0,
      unit TEXT NOT NULL,
      reorder_level REAL NOT NULL DEFAULT 0,
      godown TEXT NOT NULL,
      price_per_unit REAL NOT NULL,
      image_path TEXT
    )
  `);

  // Create dispatch_orders table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS dispatch_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challan_number TEXT UNIQUE NOT NULL,
      date TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_gstin TEXT,
      delivery_address TEXT NOT NULL,
      state TEXT NOT NULL,
      transporter_name TEXT NOT NULL,
      lr_number TEXT,
      status TEXT NOT NULL CHECK(status IN ('Pending', 'Dispatched', 'Delivered', 'Cancelled'))
    )
  `);

  // Create dispatch_items table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS dispatch_items (
      dispatch_id INTEGER NOT NULL,
      stock_item_id INTEGER NOT NULL,
      quantity REAL NOT NULL,
      price_per_unit REAL NOT NULL,
      PRIMARY KEY (dispatch_id, stock_item_id),
      FOREIGN KEY (dispatch_id) REFERENCES dispatch_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (stock_item_id) REFERENCES stock_items(id)
    )
  `);

  // Seed default data if stock_items is empty
  const itemCount = await db.get('SELECT COUNT(*) as count FROM stock_items');
  if (itemCount && itemCount.count === 0) {
    console.log('Seeding initial Indian inventory items...');
    const initialItems = [
      {
        name: 'Premium Basmati Rice (10kg Bag)',
        sku: 'BR-BAS-10KG',
        hsn_code: '10063010',
        gst_rate: 5,
        quantity: 120,
        unit: 'Bag',
        reorder_level: 20,
        godown: 'Godown A - Delhi NCR',
        price_per_unit: 950.00,
        image_path: null
      },
      {
        name: 'Cotton Yarn Spools (Grade A)',
        sku: 'TX-CY-GRDA',
        hsn_code: '52051100',
        gst_rate: 12,
        quantity: 450,
        unit: 'Pcs',
        reorder_level: 50,
        godown: 'Godown B - Surat Textiles',
        price_per_unit: 145.00,
        image_path: null
      },
      {
        name: 'Organic Haldi / Turmeric Powder (1kg Pack)',
        sku: 'SP-HLD-1KG',
        hsn_code: '09103030',
        gst_rate: 5,
        quantity: 300,
        unit: 'Pcs',
        reorder_level: 40,
        godown: 'Godown A - Delhi NCR',
        price_per_unit: 180.00,
        image_path: null
      },
      {
        name: 'LED Bulb 9W (Warm White)',
        sku: 'EL-LED-9W',
        hsn_code: '85395000',
        gst_rate: 18,
        quantity: 1200,
        unit: 'Pcs',
        reorder_level: 200,
        godown: 'Godown C - Bengaluru Tech',
        price_per_unit: 75.00,
        image_path: null
      },
      {
        name: 'Kanchipuram Handloom Silk Saree',
        sku: 'TX-KHS-01',
        hsn_code: '50072010',
        gst_rate: 5,
        quantity: 25,
        unit: 'Pcs',
        reorder_level: 5,
        godown: 'Godown B - Surat Textiles',
        price_per_unit: 4800.00,
        image_path: null
      },
      {
        name: 'Stainless Steel Dinner Set (24 Pcs)',
        sku: 'HW-SSDS-24',
        hsn_code: '73239390',
        gst_rate: 12,
        quantity: 80,
        unit: 'Box',
        reorder_level: 15,
        godown: 'Godown C - Bengaluru Tech',
        price_per_unit: 1250.00,
        image_path: null
      }
    ];

    const insertStmt = await db.prepare(`
      INSERT INTO stock_items 
      (name, sku, hsn_code, gst_rate, quantity, unit, reorder_level, godown, price_per_unit, image_path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of initialItems) {
      await insertStmt.run(
        item.name,
        item.sku,
        item.hsn_code,
        item.gst_rate,
        item.quantity,
        item.unit,
        item.reorder_level,
        item.godown,
        item.price_per_unit,
        item.image_path
      );
    }
    await insertStmt.finalize();

    // Create a default seed dispatch order
    console.log('Seeding a sample dispatch order...');
    const challanDate = new Date().toISOString().split('T')[0];
    await db.run(`
      INSERT INTO dispatch_orders
      (id, challan_number, date, customer_name, customer_gstin, delivery_address, state, transporter_name, lr_number, status)
      VALUES (1, 'DC/26-27/0001', ?, 'Rajesh Trading Corp', '07AAAAA1111A1Z1', 'Shop 45, Naya Bazar, Chandni Chowk', 'Delhi', 'Blue Dart Express', 'BD8877221', 'Pending')
    `, challanDate);

    // Basmati Rice (item_id 1) and Haldi (item_id 3)
    await db.run(`
      INSERT INTO dispatch_items (dispatch_id, stock_item_id, quantity, price_per_unit)
      VALUES (1, 1, 10, 950.00)
    `);
    await db.run(`
      INSERT INTO dispatch_items (dispatch_id, stock_item_id, quantity, price_per_unit)
      VALUES (1, 3, 20, 180.00)
    `);

    // Deduct stock for the pending order
    await db.run('UPDATE stock_items SET quantity = quantity - 10 WHERE id = 1');
    await db.run('UPDATE stock_items SET quantity = quantity - 20 WHERE id = 3');
  }

  await db.close();
}
