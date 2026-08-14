import "dotenv/config";
import { PrismaClient, Prisma, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const PASSWORD = "Password123!";

const departments = [
  { code: "IT", name: "IT Department", description: "Information technology, software and hardware support" },
  { code: "HR", name: "HR Department", description: "Human resources, recruitment and employee relations" },
  { code: "FIN", name: "Finance Department", description: "Accounting, budgeting and financial reporting" },
  { code: "OPS", name: "Operations Department", description: "Day-to-day operations and logistics" },
  { code: "MNT", name: "Maintenance Department", description: "Facility and equipment maintenance" },
  { code: "STO", name: "Stores Department", description: "Central stores, consumables and warehousing" },
] as const;

const categories = [
  { name: "Electronics", description: "Electronic devices and components" },
  { name: "Computers", description: "Desktops, laptops and peripherals" },
  { name: "Furniture", description: "Office furniture" },
  { name: "Stationery", description: "Office stationery and supplies" },
  { name: "Tools", description: "Hand tools and equipment" },
  { name: "Office Equipment", description: "Office machinery and equipment" },
  { name: "Networking Equipment", description: "Network switches, routers and cabling" },
  { name: "Consumables", description: "Consumable supplies" },
] as const;

const locations = [
  { name: "Building A - Floor 1 - Room 101", description: "IT office and server room" },
  { name: "Building A - Floor 2 - Room 201", description: "HR and finance offices" },
  { name: "Building B - Ground Floor", description: "Operations floor" },
  { name: "Warehouse", description: "Central warehouse" },
  { name: "Server Room", description: "Climate controlled server room" },
  { name: "Maintenance Workshop", description: "Tools and spare parts workshop" },
] as const;

const suppliers = [
  { name: "TechWorld Supplies", contactPerson: "David Kim", email: "sales@techworld.example", phone: "+1 555-0101", address: "100 Tech Park Ave", taxNumber: "TX-88213", notes: "Preferred IT hardware vendor" },
  { name: "OfficeMax Central", contactPerson: "Linda Park", email: "orders@officemax.example", phone: "+1 555-0102", address: "45 Commerce St", taxNumber: "TX-99120", notes: "Stationery and furniture" },
  { name: "NetCore Systems", contactPerson: "Mike Chen", email: "sales@netcore.example", phone: "+1 555-0103", address: "12 Fiber Lane", taxNumber: "TX-44510", notes: "Networking equipment" },
  { name: "ErgoFurniture Co", contactPerson: "Sara Novak", email: "hello@ergofurniture.example", phone: "+1 555-0104", address: "8 Design District", taxNumber: "TX-77215", notes: "" },
  { name: "Maintenance Depot", contactPerson: "Rob Ellis", email: "support@maintdepot.example", phone: "+1 555-0105", address: "77 Tool St", taxNumber: "TX-33188", notes: "Tools and spare parts" },
] as const;

type ItemSeed = {
  sku: string;
  name: string;
  category: string;
  subcategory?: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  unit: string;
  quantity: number;
  minStock: number;
  maxStock: number;
  unitCost: number;
  supplier: string;
  location: string;
  purchaseDate: string;
  warrantyExpiry: string | null;
  department: string;
  description?: string;
};

const inventory: ItemSeed[] = [
  // IT Department
  { sku: "IT-LAP-001", name: 'MacBook Pro 14" M3', category: "Computers", subcategory: "Laptops", brand: "Apple", model: "MBP14-M3", unit: "pcs", quantity: 14, minStock: 5, maxStock: 30, unitCost: 1999, supplier: "TechWorld Supplies", location: "Building A - Floor 1 - Room 101", purchaseDate: "2025-11-12", warrantyExpiry: "2027-11-12", department: "IT", description: "Development laptops" },
  { sku: "IT-LAP-002", name: 'Dell XPS 15"', category: "Computers", subcategory: "Laptops", brand: "Dell", model: "XPS-9530", unit: "pcs", quantity: 8, minStock: 4, maxStock: 20, unitCost: 1549, supplier: "TechWorld Supplies", location: "Building A - Floor 1 - Room 101", purchaseDate: "2025-09-02", warrantyExpiry: "2027-09-02", department: "IT" },
  { sku: "IT-MON-010", name: 'Dell UltraSharp 27" 4K Monitor', category: "Electronics", subcategory: "Monitors", brand: "Dell", model: "U2723QE", unit: "pcs", quantity: 22, minStock: 8, maxStock: 40, unitCost: 489, supplier: "TechWorld Supplies", location: "Building A - Floor 1 - Room 101", purchaseDate: "2025-10-20", warrantyExpiry: "2028-10-20", department: "IT" },
  { sku: "IT-KBD-005", name: "Logitech MX Keys Keyboard", category: "Computers", subcategory: "Peripherals", brand: "Logitech", model: "MX-KEY", unit: "pcs", quantity: 30, minStock: 10, maxStock: 60, unitCost: 99, supplier: "TechWorld Supplies", location: "Building A - Floor 1 - Room 101", purchaseDate: "2026-01-05", warrantyExpiry: "2028-01-05", department: "IT" },
  { sku: "IT-PRT-002", name: 'HP LaserJet Pro M404dn', category: "Office Equipment", subcategory: "Printers", brand: "HP", model: "M404DN", unit: "pcs", quantity: 3, minStock: 2, maxStock: 6, unitCost: 329, supplier: "OfficeMax Central", location: "Building A - Floor 1 - Room 101", purchaseDate: "2025-06-15", warrantyExpiry: "2027-06-15", department: "IT" },
  { sku: "IT-SW-100", name: "Cisco Catalyst 9300 Switch", category: "Networking Equipment", subcategory: "Switches", brand: "Cisco", model: "C9300-48T", unit: "pcs", quantity: 2, minStock: 1, maxStock: 4, unitCost: 4200, supplier: "NetCore Systems", location: "Server Room", purchaseDate: "2025-04-10", warrantyExpiry: "2028-04-10", department: "IT" },
  { sku: "IT-RTR-003", name: "FortiGate 60F Firewall", category: "Networking Equipment", subcategory: "Routers", brand: "Fortinet", model: "FG-60F", unit: "pcs", quantity: 1, minStock: 1, maxStock: 2, unitCost: 1150, supplier: "NetCore Systems", location: "Server Room", purchaseDate: "2025-05-22", warrantyExpiry: "2028-05-22", department: "IT" },
  { sku: "IT-PRJ-001", name: "Epson EB-2250U Projector", category: "Electronics", subcategory: "Projectors", brand: "Epson", model: "EB-2250U", unit: "pcs", quantity: 4, minStock: 2, maxStock: 8, unitCost: 850, supplier: "TechWorld Supplies", location: "Building A - Floor 1 - Room 101", purchaseDate: "2025-08-01", warrantyExpiry: "2027-08-01", department: "IT" },
  { sku: "IT-SSD-020", name: "Samsung 1TB NVMe SSD", category: "Electronics", subcategory: "Storage", brand: "Samsung", model: "990PRO", unit: "pcs", quantity: 0, minStock: 5, maxStock: 20, unitCost: 129, supplier: "TechWorld Supplies", location: "Server Room", purchaseDate: "2026-02-01", warrantyExpiry: "2028-02-01", department: "IT" },
  { sku: "IT-CBL-050", name: "CAT6 Ethernet Cable 2m", category: "Networking Equipment", subcategory: "Cabling", brand: "Generic", model: "CAT6-2M", unit: "pcs", quantity: 45, minStock: 20, maxStock: 200, unitCost: 4.5, supplier: "NetCore Systems", location: "Server Room", purchaseDate: "2026-01-10", warrantyExpiry: null, department: "IT" },

  // HR Department
  { sku: "HR-DSK-001", name: "Ergonomic Office Chair", category: "Furniture", subcategory: "Chairs", brand: "ErgoFurniture", model: "ERG-900", unit: "pcs", quantity: 12, minStock: 4, maxStock: 25, unitCost: 320, supplier: "ErgoFurniture Co", location: "Building A - Floor 2 - Room 201", purchaseDate: "2025-07-18", warrantyExpiry: "2030-07-18", department: "HR" },
  { sku: "HR-DES-003", name: "Adjustable Standing Desk", category: "Furniture", subcategory: "Desks", brand: "ErgoFurniture", model: "STND-150", unit: "pcs", quantity: 6, minStock: 2, maxStock: 12, unitCost: 540, supplier: "ErgoFurniture Co", location: "Building A - Floor 2 - Room 201", purchaseDate: "2025-07-18", warrantyExpiry: "2030-07-18", department: "HR" },
  { sku: "HR-STN-100", name: "A4 Paper Ream (500 sheets)", category: "Stationery", subcategory: "Paper", brand: "OfficeMax", model: "A4-80G", unit: "ream", quantity: 80, minStock: 30, maxStock: 300, unitCost: 6.5, supplier: "OfficeMax Central", location: "Building A - Floor 2 - Room 201", purchaseDate: "2026-03-01", warrantyExpiry: null, department: "HR" },
  { sku: "HR-PEN-020", name: "Gel Pens Pack (10)", category: "Stationery", subcategory: "Pens", brand: "OfficeMax", model: "GP-10", unit: "pack", quantity: 25, minStock: 10, maxStock: 80, unitCost: 8, supplier: "OfficeMax Central", location: "Building A - Floor 2 - Room 201", purchaseDate: "2026-03-01", warrantyExpiry: null, department: "HR" },
  { sku: "HR-FIL-005", name: "File Folders A4 (100)", category: "Stationery", subcategory: "Filing", brand: "OfficeMax", model: "FF-A4", unit: "box", quantity: 15, minStock: 8, maxStock: 40, unitCost: 12, supplier: "OfficeMax Central", location: "Building A - Floor 2 - Room 201", purchaseDate: "2026-02-15", warrantyExpiry: null, department: "HR" },

  // Finance Department
  { sku: "FIN-DSK-002", name: "Office Desk 160cm", category: "Furniture", subcategory: "Desks", brand: "ErgoFurniture", model: "DSK-160", unit: "pcs", quantity: 9, minStock: 3, maxStock: 15, unitCost: 380, supplier: "ErgoFurniture Co", location: "Building A - Floor 2 - Room 201", purchaseDate: "2025-07-20", warrantyExpiry: "2030-07-20", department: "FIN" },
  { sku: "FIN-CAL-001", name: "Canon LBP6030 Laser Printer", category: "Office Equipment", subcategory: "Printers", brand: "Canon", model: "LBP6030", unit: "pcs", quantity: 2, minStock: 1, maxStock: 4, unitCost: 145, supplier: "OfficeMax Central", location: "Building A - Floor 2 - Room 201", purchaseDate: "2025-10-10", warrantyExpiry: "2027-10-10", department: "FIN" },
  { sku: "FIN-CAL-002", name: "Casio Desktop Calculator", category: "Office Equipment", subcategory: "Calculators", brand: "Casio", model: "MJ-120D", unit: "pcs", quantity: 7, minStock: 4, maxStock: 15, unitCost: 18, supplier: "OfficeMax Central", location: "Building A - Floor 2 - Room 201", purchaseDate: "2026-01-15", warrantyExpiry: null, department: "FIN" },
  { sku: "FIN-SHR-001", name: "Shredder Fellowes 425Ci", category: "Office Equipment", subcategory: "Shredders", brand: "Fellowes", model: "425CI", unit: "pcs", quantity: 1, minStock: 1, maxStock: 2, unitCost: 420, supplier: "OfficeMax Central", location: "Building A - Floor 2 - Room 201", purchaseDate: "2025-12-01", warrantyExpiry: "2028-12-01", department: "FIN" },

  // Operations Department
  { sku: "OPS-PLT-001", name: "Plastic Pallet 1200x1000", category: "Consumables", subcategory: "Warehouse", brand: "Generic", model: "PLT-120", unit: "pcs", quantity: 40, minStock: 15, maxStock: 100, unitCost: 85, supplier: "OfficeMax Central", location: "Warehouse", purchaseDate: "2025-09-01", warrantyExpiry: null, department: "OPS" },
  { sku: "OPS-BOX-010", name: "Cardboard Boxes Large (50)", category: "Consumables", subcategory: "Packaging", brand: "Generic", model: "CBX-L", unit: "pack", quantity: 30, minStock: 10, maxStock: 80, unitCost: 24, supplier: "OfficeMax Central", location: "Warehouse", purchaseDate: "2026-02-01", warrantyExpiry: null, department: "OPS" },
  { sku: "OPS-TAG-005", name: "Barcode Label Rolls", category: "Consumables", subcategory: "Labels", brand: "Zebra", model: "LBL-4x6", unit: "roll", quantity: 12, minStock: 6, maxStock: 30, unitCost: 32, supplier: "TechWorld Supplies", location: "Warehouse", purchaseDate: "2026-01-20", warrantyExpiry: null, department: "OPS" },
  { sku: "OPS-SCN-002", name: "Zebra DS2208 Barcode Scanner", category: "Electronics", subcategory: "Scanners", brand: "Zebra", model: "DS2208", unit: "pcs", quantity: 5, minStock: 3, maxStock: 10, unitCost: 110, supplier: "TechWorld Supplies", location: "Warehouse", purchaseDate: "2025-11-15", warrantyExpiry: "2028-11-15", department: "OPS" },

  // Maintenance Department
  { sku: "MNT-DRL-001", name: 'Bosch GSB 13 RE Drill', category: "Tools", subcategory: "Power Tools", brand: "Bosch", model: "GSB13RE", unit: "pcs", quantity: 4, minStock: 2, maxStock: 8, unitCost: 89, supplier: "Maintenance Depot", location: "Maintenance Workshop", purchaseDate: "2025-08-12", warrantyExpiry: "2027-08-12", department: "MNT" },
  { sku: "MNT-SET-002", name: "Socket Wrench Set 46pcs", category: "Tools", subcategory: "Hand Tools", brand: "Stanley", model: "SW-46", unit: "set", quantity: 3, minStock: 2, maxStock: 6, unitCost: 75, supplier: "Maintenance Depot", location: "Maintenance Workshop", purchaseDate: "2025-08-12", warrantyExpiry: null, department: "MNT" },
  { sku: "MNT-LAD-001", name: "Aluminium Ladder 6m", category: "Tools", subcategory: "Ladders", brand: "Werner", model: "AL-6M", unit: "pcs", quantity: 2, minStock: 1, maxStock: 4, unitCost: 210, supplier: "Maintenance Depot", location: "Maintenance Workshop", purchaseDate: "2025-09-30", warrantyExpiry: null, department: "MNT" },
  { sku: "MNT-LMP-100", name: "LED Bulbs 12W (10 pack)", category: "Consumables", subcategory: "Lighting", brand: "Philips", model: "LED-12W", unit: "pack", quantity: 18, minStock: 10, maxStock: 50, unitCost: 14, supplier: "Maintenance Depot", location: "Maintenance Workshop", purchaseDate: "2026-02-20", warrantyExpiry: null, department: "MNT" },
  { sku: "MNT-FLT-001", name: "HVAC Air Filters", category: "Consumables", subcategory: "Filters", brand: "Generic", model: "HVAC-24", unit: "pcs", quantity: 0, minStock: 8, maxStock: 30, unitCost: 22, supplier: "Maintenance Depot", location: "Maintenance Workshop", purchaseDate: "2026-01-05", warrantyExpiry: null, department: "MNT" },

  // Stores Department
  { sku: "STO-GLV-100", name: "Nitrile Gloves (100 box)", category: "Consumables", subcategory: "Safety", brand: "Generic", model: "NG-100", unit: "box", quantity: 25, minStock: 15, maxStock: 60, unitCost: 9, supplier: "OfficeMax Central", location: "Warehouse", purchaseDate: "2026-01-25", warrantyExpiry: null, department: "STO" },
  { sku: "STO-MSK-050", name: "Safety Masks (50 box)", category: "Consumables", subcategory: "Safety", brand: "Generic", model: "SM-50", unit: "box", quantity: 20, minStock: 10, maxStock: 50, unitCost: 7, supplier: "OfficeMax Central", location: "Warehouse", purchaseDate: "2026-01-25", warrantyExpiry: null, department: "STO" },
  { sku: "STO-STR-001", name: "Stretch Wrap Film Roll", category: "Consumables", subcategory: "Packaging", brand: "Generic", model: "SWF-45", unit: "roll", quantity: 16, minStock: 8, maxStock: 40, unitCost: 11, supplier: "OfficeMax Central", location: "Warehouse", purchaseDate: "2026-02-10", warrantyExpiry: null, department: "STO" },
  { sku: "STO-TNY-001", name: "Forklift (Electric)", category: "Office Equipment", subcategory: "Machinery", brand: "Toyota", model: "8FBE16", unit: "pcs", quantity: 1, minStock: 1, maxStock: 2, unitCost: 14500, supplier: "Maintenance Depot", location: "Warehouse", purchaseDate: "2025-05-15", warrantyExpiry: "2030-05-15", department: "STO" },
];

const assets = [
  { assetTag: "AST-IT-001", serialNumber: "C02XK3L7QH1", itemSku: "IT-LAP-001", department: "IT", assignedTo: "it.user@example.com", location: "Building A - Floor 1 - Room 101", purchaseDate: "2025-11-12", warrantyExpiry: "2027-11-12", price: 1999, condition: "EXCELLENT", status: "ASSIGNED" },
  { assetTag: "AST-IT-002", serialNumber: "C02XK3L7QH2", itemSku: "IT-LAP-001", department: "IT", assignedTo: "dev.user@example.com", location: "Building A - Floor 1 - Room 101", purchaseDate: "2025-11-12", warrantyExpiry: "2027-11-12", price: 1999, condition: "EXCELLENT", status: "ASSIGNED" },
  { assetTag: "AST-IT-003", serialNumber: "C02XK3L7QH3", itemSku: "IT-LAP-001", department: "IT", assignedTo: null, location: "Server Room", purchaseDate: "2025-11-12", warrantyExpiry: "2027-11-12", price: 1999, condition: "GOOD", status: "AVAILABLE" },
  { assetTag: "AST-HR-001", serialNumber: "HR-CH-001", itemSku: "HR-DSK-001", department: "HR", assignedTo: "hr.manager@example.com", location: "Building A - Floor 2 - Room 201", purchaseDate: "2025-07-18", warrantyExpiry: "2030-07-18", price: 320, condition: "GOOD", status: "ASSIGNED" },
  { assetTag: "AST-MNT-001", serialNumber: "DRL-88901", itemSku: "MNT-DRL-001", department: "MNT", assignedTo: null, location: "Maintenance Workshop", purchaseDate: "2025-08-12", warrantyExpiry: "2027-08-12", price: 89, condition: "GOOD", status: "AVAILABLE" },
];

const users: Array<{
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  employeeId: string;
  role: Role;
  department: string | null;
}> = [
  { firstName: "Alex", lastName: "Morgan", email: "admin@example.com", username: "admin", employeeId: "EMP-0001", role: "SUPER_ADMIN", department: null },
  { firstName: "John", lastName: "Miller", email: "it.manager@example.com", username: "it.manager", employeeId: "EMP-0101", role: "DEPARTMENT_MANAGER", department: "IT" },
  { firstName: "Alice", lastName: "Johnson", email: "it.user@example.com", username: "it.user", employeeId: "EMP-0102", role: "DEPARTMENT_USER", department: "IT" },
  { firstName: "David", lastName: "Chen", email: "dev.user@example.com", username: "dev.user", employeeId: "EMP-0103", role: "DEPARTMENT_USER", department: "IT" },
  { firstName: "Sarah", lastName: "Williams", email: "hr.manager@example.com", username: "hr.manager", employeeId: "EMP-0201", role: "DEPARTMENT_MANAGER", department: "HR" },
  { firstName: "Emma", lastName: "Brown", email: "hr.user@example.com", username: "hr.user", employeeId: "EMP-0202", role: "DEPARTMENT_USER", department: "HR" },
  { firstName: "Michael", lastName: "Davis", email: "fin.manager@example.com", username: "fin.manager", employeeId: "EMP-0301", role: "DEPARTMENT_MANAGER", department: "FIN" },
  { firstName: "Sophia", lastName: "Garcia", email: "fin.user@example.com", username: "fin.user", employeeId: "EMP-0302", role: "DEPARTMENT_USER", department: "FIN" },
  { firstName: "James", lastName: "Wilson", email: "ops.manager@example.com", username: "ops.manager", employeeId: "EMP-0401", role: "DEPARTMENT_MANAGER", department: "OPS" },
  { firstName: "Olivia", lastName: "Martinez", email: "ops.user@example.com", username: "ops.user", employeeId: "EMP-0402", role: "DEPARTMENT_USER", department: "OPS" },
  { firstName: "Robert", lastName: "Taylor", email: "mnt.manager@example.com", username: "mnt.manager", employeeId: "EMP-0501", role: "DEPARTMENT_MANAGER", department: "MNT" },
  { firstName: "Ava", lastName: "Anderson", email: "mnt.user@example.com", username: "mnt.user", employeeId: "EMP-0502", role: "DEPARTMENT_USER", department: "MNT" },
  { firstName: "William", lastName: "Thomas", email: "sto.manager@example.com", username: "sto.manager", employeeId: "EMP-0601", role: "DEPARTMENT_MANAGER", department: "STO" },
  { firstName: "Mia", lastName: "Jackson", email: "sto.user@example.com", username: "sto.user", employeeId: "EMP-0602", role: "DEPARTMENT_USER", department: "STO" },
];

async function main() {
  console.log("Seeding database...");

  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.transferItem.deleteMany();
  await prisma.transfer.deleteMany();
  await prisma.stockRequestItem.deleteMany();
  await prisma.stockRequest.deleteMany();
  await prisma.inventoryTransaction.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.inventoryCategory.deleteMany();
  await prisma.location.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();

  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  const deptMap: Record<string, string> = {};
  for (const d of departments) {
    const dept = await prisma.department.create({
      data: { code: d.code, name: d.name, description: d.description },
    });
    deptMap[d.code] = dept.id;
  }

  const catMap: Record<string, string> = {};
  for (const c of categories) {
    const cat = await prisma.inventoryCategory.create({ data: { name: c.name, description: c.description } });
    catMap[c.name] = cat.id;
  }

  const locMap: Record<string, string> = {};
  for (const l of locations) {
    const loc = await prisma.location.create({ data: { name: l.name, description: l.description } });
    locMap[l.name] = loc.id;
  }

  const supMap: Record<string, string> = {};
  for (const s of suppliers) {
    const sup = await prisma.supplier.create({
      data: { name: s.name, contactPerson: s.contactPerson, email: s.email, phone: s.phone, address: s.address, taxNumber: s.taxNumber, notes: s.notes },
    });
    supMap[s.name] = sup.id;
  }

  const userMap: Record<string, string> = {};
  for (const u of users) {
    const user = await prisma.user.create({
      data: {
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        username: u.username,
        employeeId: u.employeeId,
        passwordHash,
        role: u.role,
        status: "ACTIVE",
        departmentId: u.department ? deptMap[u.department] : null,
        lastLoginAt: new Date(Date.now() - Math.random() * 7 * 24 * 3600 * 1000),
      },
    });
    userMap[u.email] = user.id;
  }

  for (const d of departments) {
    const managerEmail = `${d.code.toLowerCase().split(" ")[0]}.manager@example.com`;
    const manager = Object.values(users).find((u) => u.email === managerEmail);
    if (manager) {
      await prisma.department.update({
        where: { id: deptMap[d.code] },
        data: { managerId: userMap[manager.email] },
      });
    }
  }

  const adminId = userMap["admin@example.com"];
  const itemMap: Record<string, string> = {};

  for (const it of inventory) {
    const status =
      it.quantity === 0
        ? "OUT_OF_STOCK"
        : it.quantity <= it.minStock
          ? "LOW_STOCK"
          : "IN_STOCK";
    const item = await prisma.inventoryItem.create({
      data: {
        sku: it.sku,
        name: it.name,
        categoryId: catMap[it.category],
        subcategory: it.subcategory ?? null,
        description: it.description ?? null,
        brand: it.brand ?? null,
        model: it.model ?? null,
        unit: it.unit,
        quantity: it.quantity,
        minStockLevel: it.minStock,
        maxStockLevel: it.maxStock,
        unitCost: new Prisma.Decimal(it.unitCost),
        supplierId: supMap[it.supplier],
        locationId: locMap[it.location],
        departmentId: deptMap[it.department],
        purchaseDate: new Date(it.purchaseDate),
        warrantyExpiry: it.warrantyExpiry ? new Date(it.warrantyExpiry) : null,
        status: status as any,
        createdBy: adminId,
      },
    });
    itemMap[it.sku] = item.id;

    await prisma.inventoryTransaction.create({
      data: {
        itemId: item.id,
        departmentId: deptMap[it.department],
        type: "STOCK_IN",
        quantity: it.quantity,
        previousQuantity: 0,
        newQuantity: it.quantity,
        reason: "Initial stock from seed",
        reference: "SEED",
        userId: adminId,
        createdAt: new Date(Date.now() - Math.random() * 60 * 24 * 3600 * 1000),
      },
    });
  }

  for (const a of assets) {
    const itemId = itemMap[a.itemSku];
    if (!itemId) continue;
    await prisma.asset.create({
      data: {
        assetTag: a.assetTag,
        serialNumber: a.serialNumber,
        itemId,
        departmentId: deptMap[a.department],
        assignedToId: a.assignedTo ? userMap[a.assignedTo] : null,
        locationId: locMap[a.location],
        purchaseDate: new Date(a.purchaseDate),
        purchasePrice: new Prisma.Decimal(a.price),
        warrantyExpiry: new Date(a.warrantyExpiry),
        condition: a.condition as any,
        status: a.status as any,
        assignedAt: a.assignedTo ? new Date() : null,
        createdBy: adminId,
      },
    });
  }

  // Sample stock requests
  const reqItems = [
    { sku: "IT-SSD-020", qty: 6, dept: "IT", requester: "it.user@example.com" },
    { sku: "MNT-FLT-001", qty: 10, dept: "MNT", requester: "mnt.user@example.com" },
    { sku: "HR-PEN-020", qty: 5, dept: "HR", requester: "hr.user@example.com" },
  ];
  for (let i = 0; i < reqItems.length; i++) {
    const r = reqItems[i];
    const item = await prisma.inventoryItem.findUnique({ where: { id: itemMap[r.sku] } });
    await prisma.stockRequest.create({
      data: {
        requestNumber: `REQ-2026-${String(i + 1).padStart(3, "0")}`,
        requesterId: userMap[r.requester],
        departmentId: deptMap[r.dept],
        type: "ADDITIONAL_STOCK",
        reason: "Stock below minimum level",
        priority: i === 0 ? "HIGH" : "MEDIUM",
        status: i === 0 ? "PENDING" : i === 1 ? "APPROVED" : "PENDING",
        approvedById: i === 1 ? userMap["mnt.manager@example.com"] : null,
        approvedAt: i === 1 ? new Date() : null,
        items: {
          create: [{ itemId: item?.id ?? null, itemName: item?.name ?? r.sku, quantity: r.qty }],
        },
      },
    });
  }

  // Sample transfer (IT -> Finance, pending)
  await prisma.transfer.create({
    data: {
      transferNumber: "TRF-2026-001",
      sourceDepartmentId: deptMap.IT,
      destinationDepartmentId: deptMap.FIN,
      reason: "Monitor redistribution between departments",
      status: "PENDING",
      createdById: userMap["it.manager@example.com"],
      items: {
        create: [{ itemId: itemMap["IT-MON-010"], quantity: 2 }],
      },
    },
  });

  console.log(`Seed complete. ${users.length} users, ${inventory.length} items, ${departments.length} departments.`);
  console.log("Demo passwords: all accounts use", PASSWORD);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });