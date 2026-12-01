import { CommonModule } from "@angular/common";
import { Component, ViewChild, AfterViewInit, OnInit, inject, Inject, Optional, ChangeDetectionStrategy } from '@angular/core';

import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { LucideX, LucideActivity, LucideSearch, LucideHistory, LucideEdit, LucideTrash2 } from '@lucide/angular';
import { ActivityLogService, ActivityLog } from '../../core/services/activity-log.service';
import { map } from 'rxjs/operators';
import {
  UsersDirectoryService,
  UserData,
  UserInput,
  UserStatus,
  USER_ROLES,
  USER_STATUSES
} from '../../core/services/users-directory.service';
import { UserService } from '../../core/services/user.service';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-user-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    LucideX
],
  template: `
    <div class="dialog-container">
      <div class="dialog-header">
        <h2 class="dialog-title">{{ data ? 'Edit User' : 'Add New User' }}</h2>
        <button mat-icon-button (click)="dialogRef.close()" class="close-btn">
          <svg lucideX size="20"></svg>
        </button>
      </div>

      <form [formGroup]="userForm" (ngSubmit)="onSubmit()" class="user-form">
        <div class="dialog-content">
          <mat-form-field appearance="outline" class="form-field">
            <mat-label>Name</mat-label>
            <input matInput formControlName="name" placeholder="Enter full name">
            @if (userForm.get('name')?.hasError('required')) {
              <mat-error>Name is required</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="form-field">
            <mat-label>Email</mat-label>
            <input matInput formControlName="email" type="email" placeholder="Enter email address">
            @if (userForm.get('email')?.hasError('required')) {
              <mat-error>Email is required</mat-error>
            }
            @if (userForm.get('email')?.hasError('email')) {
              <mat-error>Please enter a valid email</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="form-field">
            <mat-label>Role</mat-label>
            <mat-select formControlName="role">
              <mat-option value="Admin">Admin</mat-option>
              <mat-option value="Editor">Editor</mat-option>
              <mat-option value="Contributor">Contributor</mat-option>
              <mat-option value="Designer">Designer</mat-option>
              <mat-option value="Viewer">Viewer</mat-option>
            </mat-select>
            @if (userForm.get('role')?.hasError('required')) {
              <mat-error>Role is required</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="form-field">
            <mat-label>Status</mat-label>
            <mat-select formControlName="status">
              <mat-option value="Active">Active</mat-option>
              <mat-option value="Inactive">Inactive</mat-option>
            </mat-select>
            @if (userForm.get('status')?.hasError('required')) {
              <mat-error>Status is required</mat-error>
            }
          </mat-form-field>
        </div>

        @if (validationError) {
          <p class="validation-error" role="alert">
            {{ validationError }}
          </p>
        }

        <div class="dialog-actions">
          <button mat-stroked-button type="button" (click)="dialogRef.close()">Cancel</button>
          <button mat-flat-button color="primary" type="submit" [disabled]="userForm.invalid">{{ data ? 'Save Changes' : 'Add User' }}</button>
        </div>
      </form>
    </div>
    `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .dialog-container {
      display: flex;
      flex-direction: column;
    }
    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 24px 24px 16px;
      border-bottom: 1px solid var(--border-color);
    }
    .dialog-title {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      color: var(--text-main);
    }
    .close-btn {
      color: var(--text-main);
      opacity: 0.6;
      &:hover { opacity: 1; }
    }
    .dialog-content {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .validation-error {
      color: var(--error, #dc2626);
      padding: 0 24px;
      font-size: 13px;
    }

    .form-field {
      width: 100%;
    }
    .dialog-actions {
      padding: 16px 24px 24px;
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      border-top: 1px solid var(--border-color);
    }
  `]
})
export class UserDialogComponent {
  userForm: FormGroup;
  readonly directory = inject(UsersDirectoryService);
  validationError = '';

  constructor(
    public dialogRef: MatDialogRef<UserDialogComponent>,
    private fb: FormBuilder,
    @Optional() @Inject(MAT_DIALOG_DATA) public data: UserData | null
  ) {
    this.userForm = this.fb.group({
      name: [data?.name || '', [
        Validators.required,
        Validators.maxLength(100)
      ]],
      email: [data?.email || '', [
        Validators.required,
        Validators.email,
        Validators.maxLength(254)
      ]],
      role: [data?.role || '', Validators.required],
      status: [data?.status || 'Active', Validators.required]
    });
  }

  onSubmit() {
    this.userForm.markAllAsTouched();

    if (this.userForm.invalid) return;

    const input = this.userForm.value as UserInput;

    this.validationError =
      this.directory.validate(input, this.data?.id) ?? '';

    if (this.validationError) return;

    this.dialogRef.close(input);
  }
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [MatButtonModule, LucideX],
  template: `
    <div class="dialog-container">
      <div class="dialog-header">
        <h2 class="dialog-title">Confirm Delete</h2>
        <button mat-icon-button (click)="dialogRef.close(false)" class="close-btn">
          <svg lucideX size="20"></svg>
        </button>
      </div>
      <div class="dialog-content">
        <p>Are you sure you want to delete <strong>{{ data.name }}</strong>?</p>
        <p class="text-sm">This action cannot be undone.</p>
      </div>
      <div class="dialog-actions">
        <button mat-stroked-button (click)="dialogRef.close(false)">Cancel</button>
        <button mat-flat-button color="warn" (click)="dialogRef.close(true)">Delete</button>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .dialog-container {
      display: flex;
      flex-direction: column;
    }
    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 24px 24px 16px;
      border-bottom: 1px solid var(--border-color);
    }
    .dialog-title {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      color: var(--text-main);
    }
    .close-btn {
      color: var(--text-main);
      opacity: 0.6;
      &:hover { opacity: 1; }
    }
    .dialog-content {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      color: var(--text-main);
    }
    .text-sm {
      font-size: 14px;
      opacity: 0.7;
    }
    .dialog-actions {
      padding: 16px 24px 24px;
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      border-top: 1px solid var(--border-color);
    }
  `]
})
export class ConfirmDialogComponent {

  constructor(
    public dialogRef: MatDialogRef<ConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { name: string }
  ) {}
}

@Component({
  selector: 'app-activity-log-dialog',
  standalone: true,
  imports: [CommonModule, MatButtonModule, LucideX, LucideActivity],
  template: `
    <div class="dialog-container">
      <div class="dialog-header">
        <h2 class="dialog-title">Activity Log@if (data?.userName) {
          - {{ data?.userName }}
        }</h2>
        <button mat-icon-button (click)="dialogRef.close()" class="close-btn">
          <svg lucideX size="20"></svg>
        </button>
      </div>
      <div class="dialog-content">
        @if ((logs$ | async); as logs) {
          @if (logs.length === 0) {
            <div class="empty-state">
              No recent activity found.
            </div>
          }
          <div class="log-list">
            @for (log of logs; track log) {
              <div class="log-item">
                <div class="log-icon" [ngClass]="log.action.toLowerCase()">
                  <svg lucideActivity size="16"></svg>
                </div>
                <div class="log-details">
                  <div class="log-text">
                    <strong>{{ log.userName }}</strong> {{ getActionText(log.action) }}
                    <span class="log-target">{{ log.details }}</span>
                  </div>
                  <div class="log-time">{{ log.timestamp | date:'medium' }}</div>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
    `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .dialog-container {
      display: flex;
      flex-direction: column;
      max-height: 80vh;
    }
    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 24px 24px 16px;
      border-bottom: 1px solid var(--border-color);
    }
    .dialog-title {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      color: var(--text-main);
    }
    .close-btn {
      color: var(--text-main);
      opacity: 0.6;
      &:hover { opacity: 1; }
    }
    .dialog-content {
      padding: 0;
      overflow-y: auto;
      flex: 1;
    }
    .empty-state {
      padding: 32px;
      text-align: center;
      color: var(--text-main);
      opacity: 0.6;
    }
    .log-list {
      display: flex;
      flex-direction: column;
    }
    .log-item {
      display: flex;
      gap: 16px;
      padding: 16px 24px;
      border-bottom: 1px solid var(--border-color);
      &:last-child {
        border-bottom: none;
      }
    }
    .log-icon {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--bg-color);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      opacity: 0.8;
      &.created { background: rgba(0, 182, 155, 0.1); color: #00B69B; }
      &.edited { background: rgba(98, 75, 255, 0.1); color: #624BFF; }
      &.deleted { background: rgba(249, 60, 101, 0.1); color: #F93C65; }
      &.login { background: rgba(24, 119, 242, 0.1); color: #1877F2; }
      &.logout { background: rgba(255, 179, 2, 0.1); color: #FFB302; }
    }
    .log-details {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .log-text {
      color: var(--text-main);
      font-size: 14px;
      line-height: 1.5;
    }
    .log-target {
      opacity: 0.8;
    }
    .log-time {
      font-size: 13px;
      opacity: 0.5;
      color: var(--text-main);
    }
  `]
})
export class ActivityLogDialogComponent implements OnInit {
  logs$!: Observable<ActivityLog[]>;
  activityLogService = inject(ActivityLogService);

  constructor(
    public dialogRef: MatDialogRef<ActivityLogDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { userId?: string, userName?: string } | null
  ) {}

  ngOnInit() {
    this.logs$ = this.activityLogService.logs$.pipe(
      map(logs => {
        if (this.data?.userId) {
          return logs.filter(log => log.userId === this.data?.userId);
        }
        return logs;
      })
    );
  }

  getActionText(action: string): string {
    switch(action) {
      case 'Created': return 'created user';
      case 'Edited': return 'updated user';
      case 'Deleted': return 'deleted user';
      case 'Login': return 'logged in';
      case 'Logout': return 'logged out';
      default: return 'performed action';
    }
  }
}

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    MatTableModule,
    MatCheckboxModule,
    MatPaginatorModule,
    MatSortModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    LucideSearch, LucideHistory, LucideEdit, LucideTrash2
],
  template: `
    <div class="users-page">
      <div class="page-header">
        <h1 class="page-title">Users List</h1>
        <div class="header-actions">
           <div class="search-box">
             <svg lucideSearch size="16" class="search-icon"></svg>
             <input type="text" placeholder="Search users..." [value]="searchQuery" (input)="applyFilter($event)" aria-label="Search users" class="search-input">
           </div>
           <button mat-stroked-button class="filter-btn" (click)="viewAllActivity()">
            <svg lucideHistory size="16"></svg>
            All Activity
          </button>
          <button mat-flat-button color="primary" class="add-user-btn" (click)="openAddUserDialog()">
            Add New User
          </button>
        </div>
      </div>

      <p class="demo-note">
        Demo user directory. Roles and statuses do not control
        real authentication or permissions.
      </p>

      @if (notice) {
        <p class="user-notice" role="status">{{ notice }}</p>
      }

      @if (directory.storageUnavailable()) {
        <p class="user-notice" role="alert">
          Browser storage unavailable. Changes are session-only.
        </p>
      }

      <div class="users-summary">
        <div class="summary-card">
          <span>Total Users</span>
          <strong>{{ totalUsers }}</strong>
        </div>
        <div class="summary-card">
          <span>Active Users</span>
          <strong>{{ activeUsers }}</strong>
        </div>
        <div class="summary-card">
          <span>Inactive Users</span>
          <strong>{{ inactiveUsers }}</strong>
        </div>
        <div class="summary-card">
          <span>Administrators</span>
          <strong>{{ adminUsers }}</strong>
        </div>
      </div>

      <div class="directory-toolbar">
        <label>
          Role
          <select [value]="roleFilter"
            (change)="setRoleFilter($any($event.target).value)">
            <option value="all">All roles</option>
            @for (role of roles; track role) {
              <option [value]="role">{{ role }}</option>
            }
          </select>
        </label>

        <label>
          Status
          <select [value]="statusFilter"
            (change)="setStatusFilter($any($event.target).value)">
            <option value="all">All statuses</option>
            @for (status of statuses; track status) {
              <option [value]="status">{{ status }}</option>
            }
          </select>
        </label>

        <button mat-stroked-button (click)="resetFilters()">
          Reset Filters
        </button>

        <button mat-stroked-button (click)="exportCsv()">
          <mat-icon>download</mat-icon>
          Export CSV
        </button>
      </div>

      <p class="result-count">
        Showing {{ dataSource.filteredData.length }}
        of {{ totalUsers }} users
      </p>

      @if (selectedIds.size > 0) {
        <div class="bulk-toolbar">
          <strong>{{ selectedIds.size }} selected</strong>

          <button mat-stroked-button
            (click)="bulkUpdateStatus('Active')">
            Activate
          </button>

          <button mat-stroked-button
            (click)="bulkUpdateStatus('Inactive')">
            Deactivate
          </button>

          <button mat-stroked-button
            class="bulk-delete"
            (click)="bulkDeleteUsers()">
            Delete Selected
          </button>

          <button mat-button (click)="clearSelection()">
            Clear Selection
          </button>
        </div>
      }

      <mat-card class="table-card">
        <div class="table-container">
          <table mat-table [dataSource]="dataSource" matSort>

            <ng-container matColumnDef="select">
              <th mat-header-cell *matHeaderCellDef>
                <mat-checkbox
                  aria-label="Select all filtered users"
                  [checked]="allSelected"
                  [indeterminate]="partiallySelected"
                  (change)="toggleAll($event.checked)">
                </mat-checkbox>
              </th>

              <td mat-cell *matCellDef="let user">
                <mat-checkbox
                  [aria-label]="'Select ' + user.name"
                  [checked]="selectedIds.has(user.id)"
                  (change)="toggleUser(user.id, $event.checked)">
                </mat-checkbox>
              </td>
            </ng-container>

            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef mat-sort-header> Name </th>
              <td mat-cell *matCellDef="let user"> 
                <div class="user-info-cell">
                  <div class="avatar-cell">
                    <span aria-hidden="true">
                       {{ getInitials(user.name) }}
                     </span>
                  </div>
                  {{user.name}} 
                </div>
              </td>
            </ng-container>

            <ng-container matColumnDef="email">
              <th mat-header-cell *matHeaderCellDef mat-sort-header> Email </th>
              <td mat-cell *matCellDef="let user"> {{user.email}} </td>
            </ng-container>

            <ng-container matColumnDef="role">
              <th mat-header-cell *matHeaderCellDef mat-sort-header> Role </th>
              <td mat-cell *matCellDef="let user"> {{user.role}} </td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef mat-sort-header> Status </th>
              <td mat-cell *matCellDef="let user"> 
                <span class="status-badge" [class.active]="user.status === 'Active'">
                  {{user.status}}
                </span>
              </td>
            </ng-container>

            <ng-container matColumnDef="lastActive">
              <th mat-header-cell *matHeaderCellDef> Last Active </th>
              <td mat-cell *matCellDef="let user"> {{user.lastActive}} </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef> Action </th>
              <td mat-cell *matCellDef="let user">
                <div class="row-actions">
                  <button mat-icon-button title="View Activity" class="action-history-btn" (click)="viewUserActivity(user)">
                    <svg lucideHistory size="18"></svg>
                  </button>
                  <button mat-icon-button title="Edit" class="action-edit-btn" (click)="editUser(user)">
                    <svg lucideEdit size="18"></svg>
                  </button>
                  <button mat-icon-button title="Delete" class="action-delete-btn" (click)="deleteUser(user)">
                    <svg lucideTrash2 size="18"></svg>
                  </button>
                </div>
              </td>
            </ng-container>

            <tr *matNoDataRow>
              <td class="empty-users"
                [attr.colspan]="displayedColumns.length">
                No matching users found.
              </td>
            </tr>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
          </table>
        </div>
        <mat-paginator [pageSize]="10" [pageSizeOptions]="[10, 20, 50]" showFirstLastButtons class="minimal-paginator"></mat-paginator>
      </mat-card>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .users-summary {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
    }

    .summary-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 20px;
      border: 1px solid var(--border-color);
      border-radius: 16px;
      background: var(--surface);
      color: var(--text-main);
    }

    .summary-card span {
      font-size: 13px;
      opacity: .75;
    }

    .summary-card strong {
      font-size: 28px;
      font-weight: 800;
    }

    .directory-toolbar, .bulk-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }

    .directory-toolbar label {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      color: var(--text-main);
    }

    .directory-toolbar select {
      min-height: 40px;
      padding: 8px 12px;
      background: var(--surface);
      color: var(--text-main);
      border: 1px solid var(--border-color);
      border-radius: 8px;
    }

    .bulk-toolbar {
      padding: 12px;
      border: 1px solid var(--border-color);
      border-radius: 12px;
      background: var(--surface);
      color: var(--text-main);
    }

    .bulk-delete {
      color: var(--error, #dc2626);
    }

    .result-count {
      margin: 0;
      color: var(--text-main);
      font-size: 13px;
    }

    .mat-column-select {
      width: 56px;
    }

    .table-card, .users-page {
      min-width: 0;
    }

    @media (max-width: 768px) {
      .users-summary {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 480px) {
      .summary-card {
        padding: 14px;
      }

      .directory-toolbar label {
        width: 100%;
        justify-content: space-between;
      }

      .directory-toolbar select {
        flex: 1;
        max-width: 70%;
      }

      .directory-toolbar button {
        flex: 1;
      }
    }

    .demo-note, .user-notice {
      margin: 0;
      font-size: 13px;
      color: var(--text-main);
      line-height: 1.5;
    }

    .demo-note {
      opacity: .7;
    }

    .users-page {
      display: flex;
      flex-direction: column;
      gap: 32px;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
    }

    .page-title {
      font-size: 28px;
      font-weight: 800;
      margin: 0;
      @media (max-width: 640px) {
        font-size: 24px;
        width: 100%;
      }
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      @media (max-width: 640px) {
        width: 100%;
        button { flex: 1; padding: 0 12px; font-size: 13px; }
      }
    }

    .search-box {
      position: relative;
      display: flex;
      align-items: center;
      flex: 1;
      min-width: 240px;
      @media (max-width: 640px) {
        min-width: 100%;
      }
    }

    .search-icon {
      position: absolute;
      left: 12px;
      color: var(--text-main);
      opacity: 0.5;
      display: flex;
      align-items: center;
      pointer-events: none;
    }

    .search-input {
      width: 100%;
      height: 44px;
      padding: 0 16px 0 36px;
      border-radius: 8px;
      border: 1px solid var(--border-color);
      background: transparent;
      color: var(--text-main);
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s;
      &::placeholder {
        color: var(--text-main);
        opacity: 0.5;
      }
      &:focus {
        border-color: #00B69B;
        box-shadow: 0 0 0 2px rgba(0, 182, 155, 0.1);
      }
    }

    .add-user-btn {
      border-radius: 8px;
      padding: 0 24px;
      height: 44px;
      font-weight: 700;
    }

    .filter-btn {
      border-radius: 8px;
      height: 44px;
      border-color: var(--border-color);
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--text-main);
      opacity: 0.7;
      &:hover {
        opacity: 1;
        background: var(--bg-color);
      }
    }

    .empty-users {
      padding: 32px;
      text-align: center;
      color: var(--text-main);
    }

    .search-input {
      box-sizing: border-box;
    }

    .table-card {
      border-radius: 16px;
      overflow: hidden;
      padding: 0;
    }

    .table-container {
      overflow-x: auto;
    }

    table {
      width: 100%;
      min-width: 800px;
    }

    .user-info-cell {
      display: flex;
      align-items: center;
      gap: 12px;
      font-weight: 700;
      color: var(--text-main);
    }

    .avatar-cell {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      overflow: hidden;
      background: var(--bg-color);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: var(--primary);
      font-size: 12px;
      font-weight: 700;
    }

    .status-badge {
      padding: 6px 14px;
      border-radius: 8px;
      font-size: 11px;
      font-weight: 800;
      background: rgba(249, 60, 101, 0.1);
      color: #F93C65;
      &.active {
        background: rgba(0, 182, 155, 0.1);
        color: #00B69B;
      }
    }

    .row-actions {
      display: flex;
      gap: 4px;
    }

    .action-history-btn {
      color: var(--text-main);
      opacity: 0.5;
      &:hover { 
        opacity: 1;
        background: var(--bg-color); 
      }
    }

    .action-edit-btn {
      color: var(--text-main);
      opacity: 0.7;
      &:hover { 
        opacity: 1;
        background: var(--bg-color); 
      }
    }

    .action-delete-btn {
      color: var(--error);
      opacity: 0.8;
      &:hover { 
        opacity: 1;
        background: rgba(249, 60, 101, 0.1); 
      }
    }

    .minimal-paginator {
      border-top: 1px solid var(--border-color);
    }

    ::ng-deep .mat-mdc-header-row {
      height: 56px;
    }

    ::ng-deep .mat-mdc-row {
      height: 64px;
    }

    ::ng-deep .mat-sort-header-container {
      font-weight: 800;
    }
  `]
})
export class UsersComponent implements AfterViewInit, OnInit {
  displayedColumns: string[] = ['select', 'name', 'email', 'role', 'status', 'lastActive', 'actions'];
  readonly directory = inject(UsersDirectoryService);
  readonly userService = inject(UserService);

  dataSource = new MatTableDataSource<UserData>(
    this.directory.getUsers()
  );

  notice = '';

  readonly roles = USER_ROLES;
  readonly statuses = USER_STATUSES;

  searchQuery = '';
  roleFilter = 'all';
  statusFilter = 'all';

  selectedIds = new Set<string>();

  get totalUsers(): number {
    return this.dataSource.data.length;
  }

  get activeUsers(): number {
    return this.dataSource.data.filter(
      user => user.status === 'Active'
    ).length;
  }

  get inactiveUsers(): number {
    return this.totalUsers - this.activeUsers;
  }

  get adminUsers(): number {
    return this.dataSource.data.filter(
      user => user.role === 'Admin'
    ).length;
  }

  get allSelected(): boolean {
    return this.dataSource.filteredData.length > 0 &&
      this.dataSource.filteredData.every(
        user => this.selectedIds.has(user.id)
      );
  }

  get partiallySelected(): boolean {
    return this.selectedIds.size > 0 &&
      !this.allSelected;
  }

  toggleUser(id: string, checked: boolean): void {
    if (!this.dataSource.filteredData.some(
      user => user.id === id
    )) return;

    if (checked) {
      this.selectedIds.add(id);
    } else {
      this.selectedIds.delete(id);
    }
  }

  toggleAll(checked: boolean): void {
    this.selectedIds.clear();

    if (checked) {
      for (const user of this.dataSource.filteredData) {
        this.selectedIds.add(user.id);
      }
    }
  }

  clearSelection(): void {
    this.selectedIds.clear();
  }

  setRoleFilter(value: string): void {
    if (
      value !== 'all' &&
      !this.roles.some(role => role === value)
    ) return;

    this.roleFilter = value;
    this.refreshFilters();
  }

  setStatusFilter(value: string): void {
    if (
      value !== 'all' &&
      !this.statuses.some(status => status === value)
    ) return;

    this.statusFilter = value;
    this.refreshFilters();
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.roleFilter = 'all';
    this.statusFilter = 'all';
    this.refreshFilters();
  }

  private refreshFilters(): void {
    this.selectedIds.clear();

    this.dataSource.filter = JSON.stringify({
      search: this.searchQuery.trim().toLowerCase(),
      role: this.roleFilter,
      status: this.statusFilter
    });

    this.dataSource.paginator?.firstPage();
  }

  bulkUpdateStatus(status: UserStatus): void {
    if (!this.statuses.includes(status)) return;

    const users = this.dataSource.data.filter(
      user => this.selectedIds.has(user.id) &&
        user.status !== status
    );

    const changed = this.directory.bulkStatus(
      users.map(user => user.id), status
    );

    for (const user of users) {
      this.activityLogService.addLog({
        userId: user.id,
        userName: this.actorName(),
        action: 'Edited',
        details: 'Changed status for ' + user.name +
          ' to ' + status
      });
    }

    this.reloadUsers();
    this.clearSelection();
    this.notice = changed + ' user(s) updated.';
  }

  bulkDeleteUsers(): void {
    const users = this.dataSource.data.filter(
      user => this.selectedIds.has(user.id)
    );

    if (!users.length) return;

    const dialogRef = this.dialog.open(
      ConfirmDialogComponent, {
        width: '400px',
        maxWidth: '95vw',
        data: {
          name: users.length + ' selected users'
        }
      }
    );

    dialogRef.afterClosed().subscribe(result => {
      if (result !== true) return;

      const existing = this.directory.getUsers().filter(
        user => users.some(
          selected => selected.id === user.id
        )
      );

      const removed = this.directory.bulkDelete(
        existing.map(user => user.id)
      );

      for (const user of existing) {
        this.activityLogService.addLog({
          userId: user.id,
          userName: this.actorName(),
          action: 'Deleted',
          details: 'Removed user: ' + user.name
        });
      }

      this.reloadUsers();
      this.clearSelection();
      this.notice = removed + ' user(s) deleted.';
    });
  }

  private csvCell(value: string): string {
    let safe = String(value);

    if (/^\s*[=+@-]|^[\t\r\n]/.test(safe)) {
      safe = "'" + safe;
    }

    return '"' + safe.replace(/"/g, '""') + '"';
  }

  buildCsv(): string {
    const rows = [
      ['ID', 'Name', 'Email', 'Role', 'Status', 'Last Active'],
      ...this.dataSource.filteredData.map(user => [
        user.id,
        user.name,
        user.email,
        user.role,
        user.status,
        user.lastActive
      ])
    ];

    return rows.map(
      row => row.map(value => this.csvCell(value)).join(',')
    ).join('\r\n');
  }

  exportCsv(): void {
    const blob = new Blob(
      [this.buildCsv()],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'dashstack-users.csv';

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    this.notice = 'Filtered user directory exported.';
  }

  private reloadUsers(): void {
    this.dataSource.data = this.directory.getUsers();

    const visibleIds = new Set(
      this.dataSource.filteredData.map(user => user.id)
    );

    this.selectedIds = new Set(
      [...this.selectedIds].filter(id => visibleIds.has(id))
    );
  }

  getInitials(name: string): string {
    return name.trim().split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join('');
  }

  private actorName(): string {
    return this.userService.currentUser().name;
  }

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;


  dialog = inject(MatDialog);
  activityLogService = inject(ActivityLogService);

  ngOnInit() {
    this.dataSource.filterPredicate = (data: UserData, filter: string) => {
      const criteria = JSON.parse(filter);

      const search = [
        data.name,
        data.email,
        data.role,
        data.status
      ].join(' ').toLowerCase();

      return search.includes(criteria.search) &&
        (
          criteria.role === 'all' ||
          data.role === criteria.role
        ) &&
        (
          criteria.status === 'all' ||
          data.status === criteria.status
        );
    };
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.searchQuery = filterValue;
    this.refreshFilters();
  }

  viewAllActivity() {
    this.dialog.open(ActivityLogDialogComponent, {
      width: '500px',
      maxHeight: '90vh'
    });
  }

  viewUserActivity(user: UserData) {
    this.dialog.open(ActivityLogDialogComponent, {
      width: '500px',
      maxHeight: '90vh',
      data: { userId: user.id, userName: user.name }
    });
  }

  openAddUserDialog() {
    const dialogRef = this.dialog.open(UserDialogComponent, {
      width: '440px',
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const newUser = this.directory.create(result);

        if (!newUser) {
          this.notice = 'Unable to add user. Check user details.';
          return;
        }

        this.reloadUsers();
        this.paginator?.firstPage();
        this.notice = 'User added successfully.';

        // Log activity
        this.activityLogService.addLog({
          userId: newUser.id,
          userName: this.actorName(),
          action: 'Created',
          details: `added new user: ${result.name} (${result.email})`
        });
      }
    });
  }

  editUser(user: UserData) {
    const dialogRef = this.dialog.open(UserDialogComponent, {
      width: '440px',
      data: user
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const updatedUser = this.directory.update(
          user.id, result
        );

        if (!updatedUser) {
          this.notice = 'Unable to update user.';
          return;
        }

        if (updatedUser) {
          this.reloadUsers();
          this.notice = 'User updated successfully.';

          // Log activity
          this.activityLogService.addLog({
            userId: user.id,
            userName: this.actorName(),
            action: 'Edited',
            details: `updated details for user: ${user.name}`
          });
        }
      }
    });
  }

  deleteUser(user: UserData) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: { name: user.name }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result === true) {
        if (!this.directory.delete(user.id)) return;

        this.reloadUsers();
        this.notice = 'User deleted successfully.';

        // Log activity
        this.activityLogService.addLog({
          userId: user.id,
          userName: this.actorName(),
          action: 'Deleted',
          details: `removed user: ${user.name}`
        });
      }
    });
  }
}

