# Class 3 — Instructor Teaching Script: Supabase Backend Foundation (120 minutes)

**Project:** QuickKart | **Prerequisites:** Class 1–2, React Native components, props, state, Expo Router, basic MERN knowledge.

**Aim:** Build and independently test a secure, read-only cloud product catalogue using Supabase and PostgreSQL. Stop at Postman testing. No Expo SDK installation, authentication implementation, cart, payments, storage integration or frontend changes today.

**Instructor preparation:** Have a Supabase account, Postman and the Class 2 app ready. Students should create their own projects. Never project a database password or secret key on screen. Use placeholders in shared notes. Dashboard labels can vary; SQL equivalents are provided.

## Class flow

| Time | Topic |
|---|---|
| 0–12 min | Problem framing, BaaS and architecture |
| 12–25 min | Project creation, data access, dashboard |
| 25–38 min | PostgreSQL fundamentals |
| 38–50 min | Categories table and seed data |
| 50–67 min | Products table, foreign keys, constraints |
| 67–78 min | Product seeding and SQL queries |
| 78–83 min | Break |
| 83–102 min | API keys, table permissions and RLS |
| 102–115 min | Postman and security testing |
| 115–120 min | Recap and checkpoint |

## 1. Problem framing — Why do we need a backend?

**Say:** "Open QuickKart. Tap Dairy. Where are Fresh Milk and Butter coming from? They are not coming from a server. They are coming from a TypeScript array. What happens when our store adds 10,000 products or changes prices?"

Show [categories.ts](../src/data/categories.ts), [products.ts](../src/data/products.ts), [Home](../src/app/(tabs)/index.tsx) and [Category screen](../src/app/category/%5Bid%5D.tsx). Existing code imports arrays and filters locally.

~~~ts
const categoryProducts = products.filter(
  product => product.categoryId === id
);
~~~

Explain: changes to bundled data require a code/app update; central data cannot be shared or managed dynamically this way. Today we move catalogue data to the cloud, but keep the existing UI unchanged until next class.

### Traditional backend vs BaaS

~~~text
Traditional:
Mobile app --HTTPS--> Express routes/controllers --> Mongoose --> MongoDB

Today:
Mobile app / Postman --HTTPS--> Supabase Data API --> PostgreSQL
                                     | permissions + RLS |
~~~

Backend as a Service (BaaS) provides managed backend capabilities rather than requiring every developer to write and deploy their own server. Servers still exist; the provider manages infrastructure. Supabase is the platform; PostgreSQL is the database engine. The mobile app does not connect to PostgreSQL directly.

| Requirement | Traditional MERN | Supabase |
|---|---|---|
| Database | MongoDB | PostgreSQL |
| API | Express routes | Generated Data API |
| Auth | JWT, bcrypt and custom code | Supabase Auth |
| Authorization | Middleware | Grants and RLS |
| Files | Cloudinary etc. | Storage |
| Live updates | Socket.io | Realtime |
| Custom backend logic | Node server | Edge Functions or database functions |

Firebase is another BaaS option (Firestore is document-oriented); Appwrite and Convex are alternatives. We choose Supabase because catalogue, users, carts and order items have natural relational structure, and students already know MERN. Custom business rules, authorization, transactions and trusted checkout/payment logic remain our responsibility.

Show an Express GET handler versus a future SDK query (illustration only; do not install anything):
~~~js
app.get('/products', async (req, res) => {
  const products = await Product.find();
  res.json(products);
});
~~~
~~~ts
const { data, error } = await supabase.from('products').select('*');
~~~

Ask: "Does Supabase eliminate backend engineering?" Answer: no, it removes much infrastructure work, not data modelling or security.

## 2. Create the Supabase project

### 2.1 Account and organization
1. Open https://supabase.com/dashboard and sign in (GitHub sign-in is fine).
2. Create an organization if needed: QuickKart, Personal, Free plan where available. An organization is a workspace that can contain multiple projects.
3. Select New project. Name it quick-kart-prep (students may use quick-kart-<their-name>). Generate a strong database password and store privately. Select Mumbai if offered or the nearest available region. Use a free development project if available.

### 2.2 Data access options
Before clicking Create project, configure:

| Setting | Value | Why |
|---|---|---|
| Enable Data API | ON | Clients need HTTPS APIs |
| Automatically expose new tables | OFF | Explicitly choose what tables clients may access |
| Automatic RLS | ON | Secure new tables by default where supported |

Create the project and open the dashboard. These settings are separate: Data API is the building entrance, grants are room access, and RLS determines which documents inside a room may be seen. Automatic exposure is not the same thing as enabling RLS.

### 2.3 Dashboard tour
- Table Editor: create tables, inspect and edit records.
- SQL Editor: execute PostgreSQL statements.
- Database: schemas, constraints, policies and other database objects.
- Authentication: users and sessions (later).
- Storage: files/buckets (later).
- Realtime: subscriptions (later).
- Edge Functions: trusted server-side logic (later).
- Settings / Connect / Data API integration: credentials and exposure settings.

Checkpoint: project dashboard accessible; do not share the database password. No application-specific tables yet.

## 3. PostgreSQL fundamentals

**Say:** "Think of a table as a spreadsheet with enforced rules, not just a spreadsheet."

| MongoDB | PostgreSQL |
|---|---|
| Collection | Table |
| Document | Row |
| Field | Column |
| _id | Usually id / primary key |
| Reference / populate | Foreign key / JOIN |
| Mongoose schema | Database table schema |

A table contains rows (records) and columns (attributes). A schema is a namespace inside a database. We use public for app tables; auth and storage are managed schemas. The name public does not grant public access.

| Type | Example |
|---|---|
| text | Fresh Milk, image URL |
| integer / int4 | stock 50 |
| bigint / int8 | category id |
| numeric(10,2) | price 32.50 (8 digits before decimal, 2 after; extra fractional digits are rounded) |
| boolean / bool | is_available |
| timestamptz | created_at (an instant, displayed with timezone) |
| uuid | future Auth user id |
| jsonb | optional structured metadata |

Primary key: unique, non-null row identity. Identity columns automatically generate numbers; gaps are possible. Existing app IDs are strings; database IDs will be numeric, so adapt types and route params next class. UUIDs are useful for Auth users.

Foreign key: ensures a referenced record exists. One category can have many products; each product has one required category.

~~~mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : contains
    CATEGORIES {
        bigint id PK
        text name
        text image
        timestamptz created_at
    }
    PRODUCTS {
        bigint id PK
        bigint category_id FK
        text name
        numeric price
        text quantity
        text image
        integer stock
        boolean is_available
        timestamptz created_at
    }
~~~

Constraints: PRIMARY KEY, FOREIGN KEY, NOT NULL, UNIQUE and CHECK. DEFAULT is a value supplied when omitted, not a validation constraint. Empty default is not the same as allowing NULL. Ask: "Can price be negative? Can a product refer to category 999 that does not exist?"

## 4. Create categories — Table Editor demo

1. Table Editor → public schema → New table.
2. Name: categories; description: Stores QuickKart product categories.
3. RLS ON; Realtime OFF.
4. Configure columns. Use column settings/gear to set nullable, unique and identity as applicable.

| Column | Type | Default | Nullable | Other |
|---|---|---|---|---|
| id | int8 | leave empty | No | primary key, identity ON |
| name | text | leave empty | No | unique |
| image | text | leave empty | No | |
| created_at | timestamptz | now() | No | |

Save. Identity generates ID; now() generates timestamp. Name and image must be supplied. If dashboard options differ, use SQL Editor → New query and run the following **instead of** creating the same table in UI.

~~~sql
CREATE TABLE public.categories (
    id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name text NOT NULL UNIQUE,
    image text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
~~~

Explain CREATE TABLE, schema-qualified name, each column, identity and constraints. RLS does not yet allow client reads.

### 4.1 Insert one row manually
Table Editor → categories → Insert → Insert row. Leave id and created_at to defaults. Set name to Dairy and image to:
https://images.unsplash.com/photo-1550583724-b2692b85b150?w=300
Save. Expected one row, normally id 1 in a fresh table.

Equivalent SQL (explain only if manual insert already done):
~~~sql
INSERT INTO public.categories (name, image)
VALUES ('Dairy', 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=300');
~~~

INSERT INTO targets the table; column list controls the order of VALUES. Omitted columns use defaults.

### 4.2 Insert remaining five using SQL Editor
Open SQL Editor → New query → paste → Run. Use the following once; ON CONFLICT avoids duplicate category names when rerun.

~~~sql
INSERT INTO public.categories (name, image)
VALUES
    ('Fruits', 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=300'),
    ('Vegetables', 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300'),
    ('Bakery', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=300'),
    ('Snacks', 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=300'),
    ('Beverages', 'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=300')
ON CONFLICT (name) DO NOTHING;
~~~

If Dairy was not inserted manually, run its equivalent INSERT first (only once).
Verify:
~~~sql
SELECT * FROM public.categories ORDER BY id;
SELECT name FROM public.categories;
SELECT * FROM public.categories WHERE name = 'Dairy';
~~~
Expected six categories: Dairy, Fruits, Vegetables, Bakery, Snacks, Beverages. IDs usually 1–6 but actual database IDs are authoritative. SELECT chooses columns, FROM identifies the source, WHERE filters rows, ORDER BY sorts.

## 5. Create products and establish relationships

Show existing Product type:
~~~ts
export type Product = {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  quantity: string;
  image: string;
};
~~~
Database adds stock, is_available and created_at. Use SQL naming convention category_id. Packaging quantity is a label (500 ml), stock is number of units (50 packets). is_available is an admin listing flag; stock zero can still be displayed as out of stock.

### 5.1 Table Editor
New table → public.products → RLS ON, Realtime OFF. Configure:

| Column | Type | Default | Nullable |
|---|---|---|---|
| id | int8 | identity ON | No (primary key) |
| name | text | empty | No |
| category_id | int8 | empty | No |
| price | numeric | empty | No |
| quantity | text | empty | No |
| image | text | empty | No |
| stock | int4 | 0 | No |
| is_available | bool | true | No |
| created_at | timestamptz | now() | No |

Product names need not be unique. Use numeric(10,2) if supported, otherwise adjust after saving.

### 5.2 Foreign key
In the table's Foreign Keys section (or column relationship settings), add relation:
- Source: public.products.category_id
- Referenced: public.categories.id
- On update: CASCADE
- On delete: RESTRICT

Save table. CASCADE updates dependent references when the referenced ID changes (rare in practice). RESTRICT prevents deleting a category while products reference it. ON DELETE CASCADE would delete related products; SET NULL requires a nullable column; NO ACTION generally rejects invalid references and may be deferred if configured.

If the UI cannot configure the relation, run only this after creating the table without a foreign key:
~~~sql
ALTER TABLE public.products
ADD CONSTRAINT products_category_fk
FOREIGN KEY (category_id) REFERENCES public.categories(id)
ON UPDATE CASCADE ON DELETE RESTRICT;
~~~

### 5.3 Complete SQL alternative
Use instead of the UI creation steps, not in addition to them.
~~~sql
CREATE TABLE public.products (
    id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name text NOT NULL,
    category_id bigint NOT NULL,
    price numeric(10,2) NOT NULL,
    quantity text NOT NULL,
    image text NOT NULL,
    stock integer NOT NULL DEFAULT 0,
    is_available boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT products_category_fk FOREIGN KEY (category_id)
        REFERENCES public.categories(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
~~~

### 5.4 Add database validation (both approaches)
Run once in SQL Editor after table creation:
~~~sql
ALTER TABLE public.products
ADD CONSTRAINT products_price_check CHECK (price >= 0);
ALTER TABLE public.products
ADD CONSTRAINT products_stock_check CHECK (stock >= 0);
~~~
If plain numeric was chosen in UI, run on the empty table:
~~~sql
ALTER TABLE public.products ALTER COLUMN price TYPE numeric(10,2);
~~~
Explain that constraints protect data regardless of which client sends it. Demonstrate invalid values conceptually; no need to corrupt seed data. Foreign key rejects a non-existent category. An optional index on category_id can improve lookups later; not needed for today's tiny dataset.

## 6. Seed actual QuickKart products

Seeding means adding initial development/test data. Data below matches the existing repository; stock counts are illustrative. First verify categories:
~~~sql
SELECT id, name FROM public.categories ORDER BY id;
~~~

### 6.1 First product
~~~sql
INSERT INTO public.products (name, category_id, price, quantity, image, stock)
VALUES
    ('Fresh Milk', (SELECT id FROM public.categories WHERE name = 'Dairy'), 32, '500 ml', 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=400', 50);
~~~
Explain each value. The nested SELECT is a subquery; it retrieves Dairy's actual ID rather than assuming it is 1. Because category name is unique, it returns at most one ID. A missing category returns NULL and the NOT NULL constraint rejects the insert. The database supplies id, created_at and is_available.

### 6.2 Remaining eleven products
Run only once after the first product; product names are not unique, so rerunning this script creates duplicates.

~~~sql
INSERT INTO public.products (name, category_id, price, quantity, image, stock)
VALUES
    ('Butter', (SELECT id FROM public.categories WHERE name = 'Dairy'), 60, '100 g', 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=400', 40),
    ('Fresh Apples', (SELECT id FROM public.categories WHERE name = 'Fruits'), 120, '4 pcs', 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400', 60),
    ('Bananas', (SELECT id FROM public.categories WHERE name = 'Fruits'), 50, '6 pcs', 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400', 80),
    ('Tomatoes', (SELECT id FROM public.categories WHERE name = 'Vegetables'), 35, '500 g', 'https://images.unsplash.com/photo-1546470427-e5b89cd551b8?w=400', 70),
    ('Carrots', (SELECT id FROM public.categories WHERE name = 'Vegetables'), 40, '500 g', 'https://images.unsplash.com/photo-1447175008436-054170c2e979?w=400', 45),
    ('Whole Wheat Bread', (SELECT id FROM public.categories WHERE name = 'Bakery'), 55, '1 loaf', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400', 30),
    ('Croissant', (SELECT id FROM public.categories WHERE name = 'Bakery'), 70, '2 pcs', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400', 25),
    ('Potato Chips', (SELECT id FROM public.categories WHERE name = 'Snacks'), 30, '50 g', 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=400', 100),
    ('Popcorn', (SELECT id FROM public.categories WHERE name = 'Snacks'), 45, '75 g', 'https://images.unsplash.com/photo-1578849278619-e73505e9610f?w=400', 90),
    ('Orange Juice', (SELECT id FROM public.categories WHERE name = 'Beverages'), 90, '1 L', 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=400', 35),
    ('Cold Coffee', (SELECT id FROM public.categories WHERE name = 'Beverages'), 85, '250 ml', 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=400', 55);
~~~

Verify:
~~~sql
SELECT COUNT(*) FROM public.categories;
SELECT COUNT(*) FROM public.products;
SELECT * FROM public.products ORDER BY id;
~~~
Expected 6 categories and 12 products, two in each category. If count differs, inspect rows rather than blindly rerunning INSERT.

## 7. SQL query practice

Run each query separately in SQL Editor. Ask students to predict the output before running.

~~~sql
-- All products
SELECT * FROM public.products;

-- Dairy products (resolve actual ID)
SELECT * FROM public.products
WHERE category_id = (SELECT id FROM public.categories WHERE name = 'Dairy');

-- Case-insensitive search; % matches zero or more characters
SELECT * FROM public.products WHERE name ILIKE '%milk%';

-- Sort by price
SELECT * FROM public.products ORDER BY price ASC;

-- Strictly below Rs. 50
SELECT * FROM public.products WHERE price < 50;

-- Purchasable products
SELECT * FROM public.products WHERE stock > 0 AND is_available = true;
~~~

Compare MongoDB: insertOne/insertMany → INSERT; find → SELECT/WHERE; sort → ORDER BY; updateOne → UPDATE; deleteOne → DELETE. Filtering in the database avoids downloading the whole catalogue.

### 7.1 JOIN
Product name and category name are in separate tables. JOIN matches related rows. AS creates a temporary output alias or table alias.

~~~sql
SELECT products.name AS product_name, products.price,
       categories.name AS category_name
FROM public.products
INNER JOIN public.categories
ON products.category_id = categories.id;
~~~

Shorter equivalent:
~~~sql
SELECT p.name AS product_name, p.price, c.name AS category_name
FROM public.products AS p
INNER JOIN public.categories AS c ON p.category_id = c.id;
~~~
Expected Fresh Milk | 32 | Dairy, Butter | 60 | Dairy, etc. Compare to MongoDB $lookup or Mongoose populate (similar purpose, different mechanisms).

~~~sql
SELECT c.name AS category_name, COUNT(p.id) AS total_products
FROM public.categories AS c
LEFT JOIN public.products AS p ON c.id = p.category_id
GROUP BY c.id, c.name
ORDER BY c.id;
~~~
LEFT JOIN retains categories with zero products. COUNT(p.id) counts non-null matched products, GROUP BY aggregates per category. Expected 2 for each.

**Break (5 minutes).**

## 8. Secure the backend — API keys, grants, RLS

**Say:** "If a customer can extract a mobile app key, can they change Milk from Rs. 32 to Rs. 1? We must enforce security on the backend, not trust the UI."

### 8.1 Locate connection credentials
Dashboard → Connect → App Frameworks / Client SDK → Expo or React Native (TypeScript if asked). Alternatively Settings → API Keys for keys and Connect/Data API settings for URL. Copy your own Project URL and publishable key privately for Postman.

| Connection method | Purpose |
|---|---|
| App Frameworks / SDK | HTTPS Data API; our choice |
| Direct connection | PostgreSQL client/server connection |
| Session pooler | Persistent pooled database connection |
| Transaction pooler | Short-lived/serverless database transactions |
| ORM | Prisma/Drizzle etc. |
| MCP | Tool integration for AI assistants |

No database connection string or password belongs in our mobile app.

| Key | Usage |
|---|---|
| sb_publishable_... | Public client key; subject to grants and RLS |
| sb_secret_... | Trusted backend only; privileged, bypasses RLS |
| Legacy anon key | Older client key |
| Legacy service_role key | Older privileged key; never in client |

API key identifies project/application access, not an individual logged-in user. Auth access tokens identify sessions and must be protected. Before login requests use anon; valid user sessions typically use authenticated. Privileged service_role bypasses RLS but still needs relevant grants. A public key is not a security boundary; the configured permissions are.

### 8.2 Verify RLS
Dashboard → Database → Policies (some layouts expose this under Authentication or Table Editor). Ensure RLS enabled on categories and products. Do not disable it to make API requests work.
SQL Editor → New query → Run:
~~~sql
SELECT tablename, rowsecurity FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('categories', 'products');
~~~
Both rowsecurity values should be true. If not, run:
~~~sql
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
~~~

### 8.3 Data API exposure and grants
If Table Editor says "This table cannot be accessed via the Data API", go to project Data API settings (Integrations → Data API → Settings, or follow the warning link). Verify Data API ON, public schema exposed, automatic exposure OFF. Under Exposed tables, toggle ON only categories and products; save if needed. The toggle may grant privileges, so run the following AFTER toggling to enforce least privilege. Do not toggle again afterwards without rechecking grants.

SQL Editor → New query → name QuickKart Catalog Permissions → Run:
~~~sql
REVOKE ALL PRIVILEGES ON TABLE public.categories, public.products
FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON TABLE public.categories, public.products
TO anon, authenticated;
~~~
Expected success/no rows. REVOKE removes direct grants; GRANT USAGE permits schema lookup; GRANT SELECT permits reads only. No INSERT/UPDATE/DELETE grant for customer roles. Assume a fresh project with no other inherited or column-level grants; review effective permissions if using an existing project.

The warning "No data will be returned via the Data API as no RLS policies exist on this table" is expected at this point. Table access and row access are different. A grant permits the operation; RLS determines which rows satisfy policies. With RLS enabled and no applicable policy, normal clients see no rows.

### 8.4 Create categories policy in UI
Database → Policies → categories → Create policy → custom policy.
- Name: Anyone can read categories
- Behavior: Permissive
- Command: SELECT
- Target roles: anon, authenticated
- USING expression: true
- Save policy.

USING is evaluated against each row; true allows all category rows. Permissive policies combine with OR, so avoid additional broad policies that would weaken product filtering.

SQL equivalent (alternative to UI, not another step):
~~~sql
CREATE POLICY "Anyone can read categories"
ON public.categories AS PERMISSIVE FOR SELECT
TO anon, authenticated USING (true);
~~~

### 8.5 Create products policy
Database → Policies → products → Create policy → custom policy.
- Name: Anyone can read available products
- Behavior: Permissive
- Command: SELECT
- Target roles: anon, authenticated
- USING expression: is_available = true
- Save policy.

SQL equivalent:
~~~sql
CREATE POLICY "Anyone can read available products"
ON public.products AS PERMISSIVE FOR SELECT
TO anon, authenticated USING (is_available = true);
~~~
Disabled products remain in the database but are hidden from clients. Zero stock products may still be visible (later show Out of Stock). Do not create write policies. RLS controls rows, not which columns a user sees; today all catalogue columns are intentionally public.

### 8.6 Verify
~~~sql
SELECT tablename, policyname, roles, cmd, qual
FROM pg_policies WHERE schemaname = 'public'
AND tablename IN ('categories', 'products');

SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
AND table_name IN ('categories', 'products')
AND grantee IN ('anon', 'authenticated');
~~~
Expected two SELECT policies (no extra broad policies) and SELECT grants for both roles on both tables. Check effective privileges as well:
~~~sql
SELECT role_name, table_name,
       has_table_privilege(role_name, table_name, 'SELECT') AS can_read,
       has_table_privilege(role_name, table_name, 'INSERT') AS can_insert,
       has_table_privilege(role_name, table_name, 'UPDATE') AS can_update,
       has_table_privilege(role_name, table_name, 'DELETE') AS can_delete
FROM (VALUES ('anon'), ('authenticated')) AS r(role_name)
CROSS JOIN (VALUES ('public.categories'), ('public.products')) AS t(table_name);
~~~
Expected true, false, false, false for every row.

## 9. Test APIs with Postman

Do not open VS Code yet. A backend must work independently of the mobile UI.

1. Open Postman → New HTTP request.
2. Create a Postman environment with SUPABASE_URL (your own https://<project-ref>.supabase.co) and SUPABASE_PUBLISHABLE_KEY (your own sb_publishable_... key).
3. Method GET; Authorization → No Auth.
4. Headers: apikey = {{SUPABASE_PUBLISHABLE_KEY}}, Content-Type = application/json.
5. URL: {{SUPABASE_URL}}/rest/v1/categories?select=*
6. Send. Expected 200 OK and six category rows.

~~~json
[
  {"id": 1, "name": "Dairy", "image": "https://images.unsplash.com/...", "created_at": "..."}
]
~~~
Abbreviated example only. Modern publishable keys go in apikey, not as Bearer tokens; authenticated requests later use a user access token in Authorization. Never use the secret key for customer testing.

Explain URL: project host → /rest/v1 API prefix → table → select query parameter. PostgREST translates HTTP into database operations; PostgreSQL enforces grants and RLS. No manually written Express routes.

### 9.1 More GET requests
Keep same headers; change URL. Replace IDs with actual values if different.

| URL suffix after /rest/v1 | Expected |
|---|---|
| /categories?select=* | 6 categories |
| /products?select=* | 12 enabled products |
| /products?select=*&category_id=eq.1 | Milk and Butter if Dairy ID is 1 |
| /products?select=*&id=eq.1 | Product with ID 1 if visible |
| /products?select=*&name=ilike.*milk* | Fresh Milk |
| /products?select=*&order=price.asc | Ascending price |
| /products?select=*&price=lt.50 | Prices strictly below 50 |
| /products?select=*&limit=5 | Up to five visible rows |

Operators: eq (=), neq (!=), gt (>), lt (<), gte (>=), lte (<=), ilike (case-insensitive pattern), order, limit. SQL query equivalents were demonstrated earlier. Ordering is not guaranteed unless explicitly requested.

### 9.2 Test denied writes (development project only)
Create a PATCH request using the same guest key and No Auth. Use the actual Fresh Milk ID from GET, for example:
~~~http
PATCH {{SUPABASE_URL}}/rest/v1/products?id=eq.1
apikey: {{SUPABASE_PUBLISHABLE_KEY}}
Content-Type: application/json
Prefer: return=representation
~~~
Body → raw → JSON. Use a no-op value to avoid changing price even if misconfigured:
~~~json
{"price": 32}
~~~
Expected 401/403 or permission denied (PostgreSQL 42501). A successful response is not proof that writes are safe; inspect returned rows and effective grants. Do not proceed with app integration until write grants are removed. Verify the product is still Rs. 32.

Optional safe database-level test:
~~~sql
BEGIN;
SET LOCAL ROLE anon;
UPDATE public.products SET price = 1 WHERE name = 'Fresh Milk';
ROLLBACK;
~~~
Expected permission error; if an aborted transaction remains open, run ROLLBACK. This test is transactional, never commit it.

### 9.3 Test actual RLS filtering
1. Table Editor → products → Fresh Milk → change is_available from true to false; save.
2. Repeat the products GET in Postman.
3. Expected 11 records, Milk absent, while privileged Table Editor still has 12.
4. Immediately restore is_available to true and save.
5. Repeat GET; expect 12 again.

Alternative transactional SQL test:
~~~sql
BEGIN;
UPDATE public.products SET is_available = false WHERE name = 'Fresh Milk';
SET LOCAL ROLE anon;
SELECT * FROM public.products WHERE name = 'Fresh Milk';
ROLLBACK;
~~~
Expected zero rows; rollback restores original state. The SQL Editor normally uses a privileged role, so normal SELECT there is not proof of client access.

### 9.4 Troubleshooting
| Symptom | Check |
|---|---|
| Data API inaccessible warning | API enabled, public schema exposed, table selected, grants |
| No RLS policies warning | RLS enabled but create SELECT policies |
| 200 with [] | Seed data, policy conditions, correct project/table |
| 401 | Key missing/invalid or guest role lacks privilege |
| 403 | Role lacks permission |
| 404 | URL, schema exposure, table name/schema cache |
| 400 | Invalid operators, columns or query syntax |
| Foreign key violation | Category exists and IDs match |
| Duplicate categories | UNIQUE constraint; do not reseed blindly |
| Disabled product still visible | Other permissive policies, secret key used, flag not saved |

## 10. Class wrap-up and instructor checkpoint

Ask:
1. What is the difference between Supabase and PostgreSQL?
2. Why is a publishable key safe to distribute but a secret key not?
3. What is the difference between GRANT SELECT and a SELECT RLS policy?
4. Why does products.category_id reference categories.id?
5. Why does stock differ from quantity?
6. What happens when a product is disabled?
7. Why test in Postman before integrating React Native?

Expected answers: managed backend vs database engine; restricted client key vs privileged key; operation permission vs row permission; referential integrity; inventory vs pack label; hidden from customer reads; isolate backend problems.

- [ ] Project created with Data API enabled and automatic exposure disabled.
- [ ] categories and products created, RLS enabled, foreign key and constraints configured.
- [ ] Six categories and twelve products seeded.
- [ ] SELECT, filter, search, sort and JOIN demonstrated.
- [ ] Only necessary tables exposed; customer roles read-only.
- [ ] Both SELECT RLS policies created and verified.
- [ ] Postman GET categories and products return expected data.
- [ ] Unauthorized write rejected; availability filtering verified and restored.
- [ ] Credentials kept out of GitHub and app code.

**End here.** Next class: Expo-compatible Supabase SDK installation, EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, client configuration, service layer, numeric ID adaptation, asynchronous fetching, loading/error states. No client code is changed today.

### References
- https://supabase.com/docs/guides/getting-started
- https://supabase.com/docs/guides/getting-started/api-keys
- https://supabase.com/docs/guides/api/securing-your-api
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/api
- https://www.postgresql.org/docs/current/ddl-constraints.html
- https://postgrest.org/en/stable/references/api/tables_views.html

Seed data sourced from the repository's existing categories.ts and products.ts; demo stock values are instructor-defined. UI instructions reflect the classroom walkthrough; labels may change. Expected responses are examples, not results of a live database test.
