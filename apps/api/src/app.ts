import { developerRouter } from "./modules/developer/developer.routes.js";
import { reportsRouter } from "./modules/reports/reports.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { companySettingsRouter } from "./modules/company-settings/company-settings.routes.js";
import { auditRouter } from "./modules/audit-logs/audit.routes.js";
import { ecommerceSyncRouter } from "./modules/ecommerce-sync/ecommerce-sync.routes.js";
import { customerOrderRouter } from "./modules/customer-orders/customer-order.routes.js";
import { orderRouter, orderQuoteRouter } from "./modules/sales-orders/order.routes.js";
import { quoteRouter } from "./modules/quotes/quote.routes.js";
import { paymentMethodRouter } from "./modules/payment-methods/payment-method.routes.js";
import { organizationRouter } from "./modules/organization/organization.routes.js";
import { purchaseRouter } from "./modules/purchases/purchase.routes.js";
import { transferRouter } from "./modules/transfers/transfer.routes.js";
import { inventoryRouter } from "./modules/inventory/inventory.routes.js";
import { productRouter, categoryRouter, unitRouter, taxRouter } from "./modules/products/product.routes.js";
import express from "express";
import { userRouter} from "./modules/users/user.routes.js"
import { saleRouter } from "./modules/sales/sale.routes.js";
import cors from "cors";
import helmet from "helmet";

import { env } from "./config/env.js";
import apiRoutes from "./routes/index.js";
import { roleRouter } from "./modules/roles/role.routes.js";
import { userRoleRouter } from "./modules/user-roles/user-role.routes.js";
import { permissionRouter } from "./modules/permissions/permission.routes.js";
import { rolePermissionRouter } from "./modules/role-permissions/role-permission.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";

import { cashRouter } from "./modules/cash/cash.routes.js";

import { supplierRouter } from "./modules/suppliers/supplier.routes.js";

import { customerRouter } from "./modules/customers/customer.routes.js";

export const app = express();

app.use(helmet());

app.use(cors({ origin: env.corsOrigin, }));

app.use(express.json());

app.use( "/api/v1/auth",authRouter,);

app.use("/api/v1/users", userRouter);  

app.use("/api/v1/users", userRoleRouter,);

app.use("/api/v1/roles", roleRouter);

app.use( "/api/v1/roles", rolePermissionRouter,);

app.use( "/api/v1/permissions", permissionRouter,);

app.use("/api/v1/sales", saleRouter);

app.use("/api/v1/products", productRouter);
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/units", unitRouter);
app.use("/api/v1/taxes", taxRouter);

app.use("/api/v1/inventory", inventoryRouter);
app.use("/api/v1/transfers", transferRouter);

app.use("/api/v1", apiRoutes);

app.use("/api/v1/cash", cashRouter);

app.use("/api/v1/suppliers", supplierRouter);

app.use("/api/v1/customers", customerRouter);

app.use("/api/v1/purchases", purchaseRouter);

app.use("/api/v1/organization", organizationRouter);

app.use("/api/v1/payment-methods", paymentMethodRouter);

app.use("/api/v1/quotes", quoteRouter);
app.use("/api/v1/sales-orders", orderRouter);
app.use("/api/v1/quotes", orderQuoteRouter);
app.use("/api/v1/customer-orders", customerOrderRouter);
app.use("/api/v1/ecommerce-sync", ecommerceSyncRouter);

app.use("/api/v1/audit-logs", auditRouter);

app.use("/api/v1/company-settings", companySettingsRouter);

app.use("/api/v1/dashboard", dashboardRouter);

app.use("/api/v1/reports", reportsRouter);

app.use("/api/v1/developer", developerRouter);

app.use(errorMiddleware);