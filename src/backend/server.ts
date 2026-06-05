import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import { fileURLToPath } from 'url';
import { getDbConnection, initDatabase } from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || 'ashu-secret-stock-key';
const PORT = process.env.PORT || 8080;

const app = express();
app.use(cors());
app.use(express.json());

// Setup uploads folder directory
const uploadDir = process.env.UPLOAD_DIR || path.resolve(__dirname, '../../data/uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Serve uploaded images statically
app.use('/api/uploads', express.static(uploadDir));

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, 'product-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only images (jpeg, jpg, png, gif, webp) are allowed'));
  }
});

// Middleware: Auth
interface AuthenticatedRequest extends Request {
  user?: {
    username: string;
    role: 'admin' | 'guest';
  };
}

function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    res.status(401).json({ error: 'Access token required' });
    return;
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      res.status(403).json({ error: 'Invalid or expired token' });
      return;
    }
    req.user = decoded as AuthenticatedRequest['user'];
    next();
  });
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  next();
}

// --- Auth Routes ---
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { username, password } = req.body;

  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required' });
    return;
  }

  let role: 'admin' | 'guest' | null = null;

  if (username === 'admin' && password === 'admin123') {
    role = 'admin';
  } else if (username === 'guest' && password === 'guest123') {
    role = 'guest';
  }

  if (!role) {
    res.status(401).json({ error: 'Invalid credentials. Use admin/admin123 or guest/guest123' });
    return;
  }

  const token = jwt.sign({ username, role }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { username, role } });
});

app.get('/api/auth/me', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

// --- Stock Routes ---
app.get('/api/stock', authenticateToken, async (req: Request, res: Response) => {
  try {
    const db = await getDbConnection();
    const items = await db.all('SELECT * FROM stock_items ORDER BY name ASC');
    await db.close();
    res.json(items);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/stock', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  const { name, sku, hsn_code, gst_rate, quantity, unit, reorder_level, godown, price_per_unit, image_path } = req.body;

  if (!name || !sku || !hsn_code || gst_rate === undefined || quantity === undefined || !unit || !godown || price_per_unit === undefined) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  try {
    const db = await getDbConnection();
    const result = await db.run(`
      INSERT INTO stock_items 
      (name, sku, hsn_code, gst_rate, quantity, unit, reorder_level, godown, price_per_unit, image_path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, name, sku, hsn_code, Number(gst_rate), Number(quantity), unit, Number(reorder_level), godown, Number(price_per_unit), image_path || null);
    
    const newItem = await db.get('SELECT * FROM stock_items WHERE id = ?', result.lastID);
    await db.close();
    res.status(201).json(newItem);
  } catch (error: any) {
    if (error.message.includes('UNIQUE constraint failed: stock_items.sku')) {
      res.status(400).json({ error: 'SKU already exists' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

app.put('/api/stock/:id', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, sku, hsn_code, gst_rate, quantity, unit, reorder_level, godown, price_per_unit, image_path } = req.body;

  if (!name || !sku || !hsn_code || gst_rate === undefined || quantity === undefined || !unit || !godown || price_per_unit === undefined) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  try {
    const db = await getDbConnection();
    await db.run(`
      UPDATE stock_items 
      SET name = ?, sku = ?, hsn_code = ?, gst_rate = ?, quantity = ?, unit = ?, reorder_level = ?, godown = ?, price_per_unit = ?, image_path = ?
      WHERE id = ?
    `, name, sku, hsn_code, Number(gst_rate), Number(quantity), unit, Number(reorder_level), godown, Number(price_per_unit), image_path || null, id);
    
    const updatedItem = await db.get('SELECT * FROM stock_items WHERE id = ?', id);
    await db.close();
    
    if (!updatedItem) {
      res.status(404).json({ error: 'Stock item not found' });
      return;
    }
    res.json(updatedItem);
  } catch (error: any) {
    if (error.message.includes('UNIQUE constraint failed: stock_items.sku')) {
      res.status(400).json({ error: 'SKU already exists' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

app.delete('/api/stock/:id', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const db = await getDbConnection();
    const item = await db.get('SELECT * FROM stock_items WHERE id = ?', id);
    if (!item) {
      res.status(404).json({ error: 'Stock item not found' });
      await db.close();
      return;
    }

    // Check if item is used in any dispatch
    const check = await db.get('SELECT COUNT(*) as count FROM dispatch_items WHERE stock_item_id = ?', id);
    if (check && check.count > 0) {
      res.status(400).json({ error: 'Cannot delete item that is linked to a dispatch challan. Consider setting its stock to 0 instead.' });
      await db.close();
      return;
    }

    await db.run('DELETE FROM stock_items WHERE id = ?', id);
    await db.close();
    res.json({ message: 'Stock item deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- Image Upload Route ---
app.post('/api/upload', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No image file uploaded' });
      return;
    }
    // Return relative URL for static service
    res.json({ image_url: `/api/uploads/${req.file.filename}` });
  });
});

// --- Dispatch Routes ---
app.get('/api/dispatches', authenticateToken, async (req: Request, res: Response) => {
  try {
    const db = await getDbConnection();
    // Get all orders
    const orders = await db.all('SELECT * FROM dispatch_orders ORDER BY id DESC');
    
    // Format dispatch list with nested items
    const fullOrders = [];
    for (const order of orders) {
      const items = await db.all(`
        SELECT di.*, si.name, si.sku, si.hsn_code, si.gst_rate, si.unit
        FROM dispatch_items di
        JOIN stock_items si ON di.stock_item_id = si.id
        WHERE di.dispatch_id = ?
      `, order.id);
      fullOrders.push({
        ...order,
        items
      });
    }
    await db.close();
    res.json(fullOrders);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/dispatches', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { customer_name, customer_gstin, delivery_address, state, transporter_name, lr_number, items } = req.body;

  if (!customer_name || !delivery_address || !state || !transporter_name || !items || !Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Missing required dispatch fields' });
    return;
  }

  const db = await getDbConnection();
  try {
    // Start transaction
    await db.run('BEGIN TRANSACTION');

    // 1. Verify item stock levels and fetch unit prices
    const itemsToInsert = [];
    for (const reqItem of items) {
      const stockItem = await db.get('SELECT * FROM stock_items WHERE id = ?', reqItem.stock_item_id);
      if (!stockItem) {
        throw new Error(`Stock item with ID ${reqItem.stock_item_id} not found`);
      }
      if (stockItem.quantity < reqItem.quantity) {
        throw new Error(`Insufficient stock for "${stockItem.name}". Available: ${stockItem.quantity} ${stockItem.unit}, Requested: ${reqItem.quantity}`);
      }
      itemsToInsert.push({
        stock_item_id: stockItem.id,
        quantity: Number(reqItem.quantity),
        price_per_unit: stockItem.price_per_unit,
      });
    }

    // 2. Generate Challan Number
    // Format: DC/YY-YY/XXXX. Let's do current financial year.
    // e.g. Jun 2026 is FY 2026-27
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed
    let fyStart = currentYear;
    let fyEnd = currentYear + 1;
    if (currentMonth < 3) { // Jan, Feb, Mar are in previous FY
      fyStart = currentYear - 1;
      fyEnd = currentYear;
    }
    const fyStr = `${fyStart.toString().slice(-2)}-${fyEnd.toString().slice(-2)}`;
    
    // Count orders in current FY to get serial number
    const countResult = await db.get(`
      SELECT COUNT(*) as count FROM dispatch_orders 
      WHERE challan_number LIKE ?
    `, `DC/${fyStr}/%`);
    const nextSerial = (countResult ? countResult.count : 0) + 1;
    const challan_number = `DC/${fyStr}/${nextSerial.toString().padStart(4, '0')}`;

    // 3. Create Dispatch Order
    const dateStr = now.toISOString().split('T')[0];
    const result = await db.run(`
      INSERT INTO dispatch_orders 
      (challan_number, date, customer_name, customer_gstin, delivery_address, state, transporter_name, lr_number, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
    `, challan_number, dateStr, customer_name, customer_gstin || null, delivery_address, state, transporter_name, lr_number || null);

    const dispatchId = result.lastID;

    // 4. Insert items and subtract stock
    for (const item of itemsToInsert) {
      await db.run(`
        INSERT INTO dispatch_items (dispatch_id, stock_item_id, quantity, price_per_unit)
        VALUES (?, ?, ?, ?)
      `, dispatchId, item.stock_item_id, item.quantity, item.price_per_unit);

      await db.run(`
        UPDATE stock_items 
        SET quantity = quantity - ? 
        WHERE id = ?
      `, item.quantity, item.stock_item_id);
    }

    // Commit Transaction
    await db.run('COMMIT');

    // Retrieve full created dispatch
    const createdOrder = await db.get('SELECT * FROM dispatch_orders WHERE id = ?', dispatchId);
    const createdItems = await db.all(`
      SELECT di.*, si.name, si.sku, si.hsn_code, si.gst_rate, si.unit
      FROM dispatch_items di
      JOIN stock_items si ON di.stock_item_id = si.id
      WHERE di.dispatch_id = ?
    `, dispatchId);

    await db.close();

    res.status(201).json({
      ...createdOrder,
      items: createdItems
    });

  } catch (error: any) {
    await db.run('ROLLBACK');
    await db.close();
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/dispatches/:id/status', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ['Pending', 'Dispatched', 'Delivered', 'Cancelled'];
  if (!status || !validStatuses.includes(status)) {
    res.status(400).json({ error: 'Invalid dispatch status' });
    return;
  }

  const db = await getDbConnection();
  try {
    await db.run('BEGIN TRANSACTION');

    const order = await db.get('SELECT * FROM dispatch_orders WHERE id = ?', id);
    if (!order) {
      throw new Error('Dispatch order not found');
    }

    const currentStatus = order.status;
    
    // Handle stock correction if status transitions to/from Cancelled
    if (status === 'Cancelled' && currentStatus !== 'Cancelled') {
      // Refund all stock
      const items = await db.all('SELECT * FROM dispatch_items WHERE dispatch_id = ?', id);
      for (const item of items) {
        await db.run('UPDATE stock_items SET quantity = quantity + ? WHERE id = ?', item.quantity, item.stock_item_id);
      }
    } else if (status !== 'Cancelled' && currentStatus === 'Cancelled') {
      // Re-deduct stock, checking if there is enough stock available first
      const items = await db.all('SELECT * FROM dispatch_items WHERE dispatch_id = ?', id);
      for (const item of items) {
        const stockItem = await db.get('SELECT * FROM stock_items WHERE id = ?', item.stock_item_id);
        if (!stockItem || stockItem.quantity < item.quantity) {
          throw new Error(`Cannot reactivate dispatch. Insufficient stock for "${stockItem?.name || 'Item ID ' + item.stock_item_id}"`);
        }
      }
      // Deduct
      for (const item of items) {
        await db.run('UPDATE stock_items SET quantity = quantity - ? WHERE id = ?', item.quantity, item.stock_item_id);
      }
    }

    await db.run('UPDATE dispatch_orders SET status = ? WHERE id = ?', status, id);
    await db.run('COMMIT');

    const updatedOrder = await db.get('SELECT * FROM dispatch_orders WHERE id = ?', id);
    const updatedItems = await db.all(`
      SELECT di.*, si.name, si.sku, si.hsn_code, si.gst_rate, si.unit
      FROM dispatch_items di
      JOIN stock_items si ON di.stock_item_id = si.id
      WHERE di.dispatch_id = ?
    `, id);

    await db.close();
    res.json({
      ...updatedOrder,
      items: updatedItems
    });
  } catch (error: any) {
    await db.run('ROLLBACK');
    await db.close();
    res.status(400).json({ error: error.message });
  }
});

// --- Host React Frontend Static Assets in Production ---
const clientDistPath = path.resolve(__dirname, '../frontend'); // or direct root dist
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('/*splat', (req: Request, res: Response) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  // If dist isn't available (local dev backend mode), return API notification
  app.get('/', (req: Request, res: Response) => {
    res.send('Stock Management & Dispatch API is running. Client build was not found.');
  });
}

// Start Server after DB init
initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}).catch((err) => {
  console.error('Failed to initialize database:', err);
});
