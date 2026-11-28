import { Routes } from "@angular/router";
import { AuthGuard } from "@core/guard/auth.guard";
import { PackageRepairComponent } from "./package-repair.component";

export const PACKAGE_REPAIR_ROUTES: Routes = [
  {
    path: "",
    component: PackageRepairComponent,
    canActivate: [AuthGuard],
    data: {
      expectedFunctions: [
        'PACKAGE_REPAIR_EDIT',
        'PACKAGE_REPAIR_DELETE',
        'PACKAGE_REPAIR_VIEW'
      ]
    }
  }
];