# Delivery Route Planner (LG-3)

REST API for managing delivery orders, riders, and daily route assignments with JWT authentication, role-based access control, and MongoDB Atlas persistence.

## Tech Stack

- **Runtime:** Node.js & Express
- **Database:** MongoDB Atlas with Mongoose
- **Authentication & Security:** `bcryptjs`, `jsonwebtoken`, `dotenv`
- **Dev Tools:** `nodemon`, Node built-in test runner (`node --test`)

## Project Structure

```text
├── config/
│   └── db.js                  # MongoDB connection helper
├── controllers/
│   ├── authController.js      # Register & login handlers
│   ├── deliveryController.js  # Delivery CRUD, filtering, sorting & assignment rules
│   └── riderController.js     # Rider CRUD handlers
├── middleware/
│   ├── authMiddleware.js      # JWT verification (401 on failure)
│   ├── roleMiddleware.js      # Role-based access check (403 on unauthorized role)
│   ├── validate.js            # Request payload & ObjectId validation (400)
│   └── errorHandler.js        # Global JSON error handler (no stack traces)
├── models/
│   ├── User.js                # User schema (name, email, password, role)
│   ├── Rider.js               # Rider schema (name, phone, vehicle)
│   └── Delivery.js            # Delivery schema (addresses, date, status, rider ref)
├── postman/
│   ├── Delivery_Route_Planner.postman_collection.json
│   └── Delivery_Route_Planner.postman_environment.json
├── routes/
│   ├── authRoutes.js
│   ├── deliveryRoutes.js
│   └── riderRoutes.js
├── tests/
│   └── api.test.js            # Automated API & rule verification tests
├── app.js                     # Express app configuration
├── server.js                  # Entry point (connects to DB before listening)
├── seed.js                    # Shared seed data for demo & Data rule testing
├── .env.example               # Template environment variables
└── .gitignore
```

## Setup & Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env` from `.env.example`:**
   ```bash
   cp .env.example .env
   ```
   Generate a secure `JWT_SECRET` (32+ bytes hex):
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. **Environment Variables (`.env`):**

   | Variable | Description | Example |
   |---|---|---|
   | `PORT` | Port the HTTP server listens on | `5000` |
   | `MONGO_URI` | MongoDB Atlas SRV connection string with database name | `mongodb+srv://delivery_app:<password>@<cluster>.mongodb.net/delivery_planner?retryWrites=true&w=majority` |
   | `JWT_SECRET` | Random hex string (32+ chars) for signing JWTs | `<generated-64-char-hex>` |
   | `JWT_EXPIRES_IN` | JWT lifetime | `1h` |
   | `DISPATCHER_PASSKEY` | Universal passkey required to register a `dispatcher` | `<secret-passkey>` |
   | `RIDER_PASSKEY` | Universal passkey required to register a `rider` | `<secret-passkey>` |

4. **Seed sample data (optional, recommended for demoing the Data rule):**
   ```bash
   npm run seed
   ```
   This creates:
   - **Dispatcher account:** `dispatcher@delivery.com` / `Dispatch@123`
   - **Rider account:** `rider@delivery.com` / `Rider@123`
   - **2 Riders:** `Arjun Mehta` (Tata Ace Van) and `Priya Nair` (Electric Scooter)
   - **12 Deliveries on `2026-12-15`:** 10 assigned to Rider 1, 1 pending, and 1 delivered

5. **Run the server:**
   ```bash
   npm run dev   # development with nodemon
   npm start     # production
   ```

6. **Run automated tests (no database required):**
   ```bash
   npm test
   ```

## API Endpoints

| Method & Path | Access | Description |
|---|---|---|
| `GET /health` | Public | Server health check |
| `POST /api/auth/register` | Public | Register a `dispatcher` or `rider` |
| `POST /api/auth/login` | Public | Authenticate and receive a JWT |
| `GET /api/riders` | Logged in | List all riders |
| `POST /api/riders` | Logged in | Create a rider |
| `GET /api/riders/:id` | Logged in | Get rider by ID |
| `PUT /api/riders/:id` | Logged in | Update rider by ID |
| `DELETE /api/riders/:id` | Logged in | Delete rider by ID |
| `GET /api/deliveries` | Logged in | List deliveries (`?status=`, `?search=`, `?sort=deliveryDate`) |
| `POST /api/deliveries` | Logged in | Create a delivery |
| `GET /api/deliveries/:id` | Logged in | Get delivery by ID |
| `PUT /api/deliveries/:id` | Logged in | Update delivery by ID |
| `DELETE /api/deliveries/:id` | Logged in | Delete delivery by ID |
| `PATCH /api/deliveries/:id/assign` | Dispatcher only | Assign a rider to a delivery |

## Business Rules

- **Access Rule:** `PATCH /api/deliveries/:id/assign` requires a valid JWT (`401` if missing/invalid) and `role === 'dispatcher'` (`403` for riders).
- **Limit Rule:** Assigning or reassigning a delivery with `status === 'delivered'` returns `409 Conflict`.
- **Data Rule:** A rider cannot be assigned more than **10 deliveries on the same calendar day** (compared by UTC date, ignoring time of day). Attempting an 11th assignment returns `409 Conflict`.

## Postman Collection

Import both files from `postman/`:
- `postman/Delivery_Route_Planner.postman_collection.json`
- `postman/Delivery_Route_Planner.postman_environment.json`

Run **Login Dispatcher (Saves {{token}})** first — its **Tests** script automatically saves the JWT into `{{token}}`.

## Security & Coursework Limitation

- For group coursework convenience, MongoDB Atlas Network Access may be configured as `0.0.0.0/0` (Allow access from anywhere) so all teammates can connect. In production, access should be restricted to specific IP addresses or private subnets/VPC peering.
- Never commit `.env` to version control.
