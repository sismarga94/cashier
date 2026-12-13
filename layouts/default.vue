<template>
  <div class="app-shell">
    <!-- Sidebar -->
    <nav
      class="sidebar"
      :class="{ 'sidebar--collapsed': sidebarCollapsed, 'sidebar--open': mobileOpen }"
      aria-label="Main navigation"
    >
      <!-- Brand -->
      <div class="sidebar__brand">
        <i class="pi pi-receipt sidebar__brand-icon" aria-hidden="true" />
        <span class="sidebar__brand-name">Restaurant POS</span>
      </div>

      <!-- Navigation -->
      <div class="sidebar__nav" role="navigation">
        <template v-for="group in menuGroups" :key="group.name">
          <p class="sidebar__group-label">{{ group.name }}</p>
          <NuxtLink
            v-for="item in group.items"
            :key="item.code"
            :to="item.route"
            class="sidebar__item"
            :aria-current="isActive(item.route) ? 'page' : undefined"
            @click="closeMobileSidebar"
          >
            <i :class="item.icon" class="sidebar__item-icon" aria-hidden="true" />
            <span class="sidebar__item-label">{{ item.name }}</span>
          </NuxtLink>
        </template>
      </div>

      <!-- User info -->
      <div class="sidebar__footer">
        <div class="sidebar__user">
          <div class="sidebar__user-avatar" aria-hidden="true">
            {{ userInitial }}
          </div>
          <div class="sidebar__user-info">
            <p class="sidebar__user-name">{{ authStore.currentUser?.fullname }}</p>
            <p class="sidebar__user-role">{{ authStore.currentUser?.roleName }}</p>
          </div>
        </div>
        <button
          class="sidebar__logout"
          type="button"
          aria-label="Logout"
          @click="handleLogout"
        >
          <i class="pi pi-sign-out" aria-hidden="true" />
        </button>
      </div>
    </nav>

    <!-- Mobile overlay -->
    <div
      v-if="mobileOpen"
      class="sidebar-overlay"
      aria-hidden="true"
      @click="closeMobileSidebar"
    />

    <!-- Main content area -->
    <div class="main-wrapper">
      <!-- Topbar -->
      <header class="topbar" role="banner">
        <button
          class="topbar__menu-btn"
          type="button"
          :aria-label="sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
          :aria-expanded="!sidebarCollapsed"
          @click="toggleSidebar"
        >
          <i class="pi pi-bars" aria-hidden="true" />
        </button>

        <!-- Breadcrumb -->
        <nav class="topbar__breadcrumb" aria-label="Breadcrumb">
          <ol class="breadcrumb">
            <li v-for="(crumb, idx) in breadcrumbs" :key="idx" class="breadcrumb__item">
              <NuxtLink v-if="crumb.route && idx < breadcrumbs.length - 1" :to="crumb.route">
                {{ crumb.label }}
              </NuxtLink>
              <span v-else :aria-current="idx === breadcrumbs.length - 1 ? 'page' : undefined">
                {{ crumb.label }}
              </span>
            </li>
          </ol>
        </nav>

        <div class="topbar__actions">
          <!-- Active store badge -->
          <span v-if="activeStoreName" class="topbar__store-badge">
            <i class="pi pi-building" aria-hidden="true" />
            {{ activeStoreName }}
          </span>

          <!-- Clock -->
          <time class="topbar__clock" :datetime="currentTime">{{ displayTime }}</time>
        </div>
      </header>

      <!-- Page content -->
      <main class="page-content" id="main-content" tabindex="-1">
        <slot />
      </main>
    </div>

    <!-- Toast notifications -->
    <Toast position="top-right" />

    <!-- Confirm dialog -->
    <ConfirmDialog />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
import { useAuthStore } from '~/stores/authStore'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { SettingsService } from '~/application/services/SettingsService'

defineOptions({ name: 'DefaultLayout' })

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

// --- Sidebar state ---
const sidebarCollapsed = ref(false)
const mobileOpen = ref(false)

function toggleSidebar() {
  if (window.innerWidth < 1024) {
    mobileOpen.value = !mobileOpen.value
  } else {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }
}

function closeMobileSidebar() {
  mobileOpen.value = false
}

// Close sidebar on resize to desktop
function handleResize() {
  if (window.innerWidth >= 1024) mobileOpen.value = false
}

onMounted(() => window.addEventListener('resize', handleResize))
onUnmounted(() => window.removeEventListener('resize', handleResize))

// --- Menu ---
// In Phase 1, we show a static menu built from the groups we know.
// Phase 3 will replace this with dynamic menus from the MenuService
// driven by role permissions.
const staticMenuGroups = [
  {
    name: 'Dashboard',
    items: [{ code: 'DASHBOARD', name: 'Dashboard', route: '/dashboard', icon: 'pi pi-home' }],
  },
  {
    name: 'POS',
    items: [
      { code: 'POS',      name: 'Cashier',  route: '/pos',      icon: 'pi pi-shopping-cart' },
      { code: 'ORDERS',   name: 'Orders',   route: '/orders',   icon: 'pi pi-list' },
      { code: 'PAYMENTS', name: 'Payments', route: '/payments', icon: 'pi pi-credit-card' },
    ],
  },
  {
    name: 'Inventory',
    items: [
      { code: 'PRODUCTS',   name: 'Products',   route: '/inventory/products',   icon: 'pi pi-box' },
      { code: 'CATEGORIES', name: 'Categories', route: '/inventory/categories', icon: 'pi pi-tags' },
      { code: 'STOCK',      name: 'Stock',      route: '/inventory/stock',      icon: 'pi pi-warehouse' },
    ],
  },
  {
    name: 'Administration',
    items: [
      { code: 'USERS',         name: 'Users',         route: '/users',         icon: 'pi pi-users' },
      { code: 'ROLES',         name: 'Roles',         route: '/roles',         icon: 'pi pi-shield' },
      { code: 'MENUS',         name: 'Menu Config',   route: '/menus',         icon: 'pi pi-sitemap' },
      { code: 'ACCESS_MATRIX', name: 'Access Matrix', route: '/access-matrix', icon: 'pi pi-lock' },
      { code: 'STORES',        name: 'Stores',        route: '/stores',        icon: 'pi pi-building' },
      { code: 'SESSIONS',      name: 'Sessions',      route: '/sessions',      icon: 'pi pi-desktop' },
      { code: 'AUDIT',         name: 'Audit Log',     route: '/audit',         icon: 'pi pi-history' },
    ],
  },
  {
    name: 'Reports',
    items: [
      { code: 'REPORT_SALES',   name: 'Sales Report',   route: '/reports/sales',   icon: 'pi pi-chart-bar' },
      { code: 'REPORT_STOCK',   name: 'Stock Report',   route: '/reports/stock',   icon: 'pi pi-chart-line' },
      { code: 'REPORT_PAYMENT', name: 'Payment Report', route: '/reports/payments', icon: 'pi pi-chart-pie' },
    ],
  },
  {
    name: 'Settings',
    items: [
      { code: 'SETTINGS_GENERAL',  name: 'General',          route: '/settings/general',  icon: 'pi pi-cog' },
      { code: 'SETTINGS_DATABASE', name: 'Database',         route: '/settings/database', icon: 'pi pi-database' },
      { code: 'SETTINGS_SYNC',     name: 'Synchronization',  route: '/settings/sync',     icon: 'pi pi-sync' },
      { code: 'SETTINGS_RECEIPT',  name: 'Receipt',          route: '/settings/receipt',  icon: 'pi pi-print' },
      { code: 'SETTINGS_PAYMENT',  name: 'Payment Methods',  route: '/settings/payment',  icon: 'pi pi-wallet' },
    ],
  },
]

const menuGroups = staticMenuGroups

function isActive(routePath: string): boolean {
  return route.path === routePath || route.path.startsWith(routePath + '/')
}

// --- User info ---
const userInitial = computed(() => {
  const name = authStore.currentUser?.fullname ?? authStore.currentUser?.username ?? '?'
  return name.charAt(0).toUpperCase()
})

// --- Active store ---
const activeStoreName = ref<string | null>(null)
onMounted(async () => {
  try {
    const settings = getServiceSync<SettingsService>(TOKENS.SettingsService)
    activeStoreName.value = await settings.get('restaurant_name', '')
  } catch {
    // Container may not be ready on first hydration
  }
})

// --- Breadcrumb ---
interface Crumb { label: string; route?: string }
const breadcrumbs = computed<Crumb[]>(() => {
  const segments = route.path.split('/').filter(Boolean)
  const crumbs: Crumb[] = [{ label: 'Home', route: '/dashboard' }]
  let path = ''
  for (const seg of segments) {
    path += `/${seg}`
    crumbs.push({
      label: seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, ' '),
      route: path,
    })
  }
  return crumbs
})

// --- Clock ---
const currentTime = ref(new Date().toISOString())
const displayTime = computed(() => {
  return new Date(currentTime.value).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })
})

let clockInterval: ReturnType<typeof setInterval>
onMounted(() => {
  clockInterval = setInterval(() => {
    currentTime.value = new Date().toISOString()
  }, 1000)
})
onUnmounted(() => clearInterval(clockInterval))

// --- Logout ---
async function handleLogout() {
  await authStore.logout()
  router.push('/login')
}
</script>

<style lang="scss" scoped>
.app-shell {
  display: grid;
  grid-template-columns: var(--sidebar-width) 1fr;
  min-height: 100dvh;
  background: var(--color-bg);

  @include max-lg {
    grid-template-columns: 1fr;
  }
}

// ── Sidebar ────────────────────────────────────────────────
.sidebar {
  position: fixed;
  inset-block: 0;
  inset-inline-start: 0;
  width: $sidebar-width;
  background: $sidebar-bg;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  z-index: $z-sticky;
  transition: width $transition-base, transform $transition-base;
  @include custom-scrollbar;

  @include max-lg {
    transform: translateX(-100%);
    width: $sidebar-width;

    &--open {
      transform: translateX(0);
      box-shadow: $shadow-lg;
    }
  }

  &--collapsed {
    width: $sidebar-collapsed;

    .sidebar__brand-name,
    .sidebar__item-label,
    .sidebar__group-label,
    .sidebar__user-info {
      display: none;
    }

    .sidebar__item {
      justify-content: center;
      padding-inline: $space-4;
    }
  }
}

.sidebar__brand {
  @include flex-start;
  gap: $space-3;
  padding: $space-6 $space-4;
  border-bottom: 1px solid rgb(255 255 255 / 8%);
  flex-shrink: 0;
}

.sidebar__brand-icon {
  font-size: $text-xl;
  color: $sidebar-accent;
  flex-shrink: 0;
}

.sidebar__brand-name {
  font-size: $text-md;
  font-weight: $font-bold;
  color: $sidebar-text-active;
  white-space: nowrap;
}

.sidebar__nav {
  flex: 1;
  padding: $space-4 $space-2;
}

.sidebar__group-label {
  font-size: $text-xs;
  font-weight: $font-semibold;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  color: rgb(255 255 255 / 35%);
  padding: $space-4 $space-3 $space-2;
  margin-top: $space-2;

  &:first-child { margin-top: 0; }
}

.sidebar__item {
  @include flex-start;
  gap: $space-3;
  padding: $space-3 $space-3;
  border-radius: $radius-md;
  color: $sidebar-text;
  font-size: $text-sm;
  font-weight: $font-medium;
  text-decoration: none;
  transition: background $transition-fast, color $transition-fast;
  min-height: $touch-target-min;

  &:hover {
    background: rgb(255 255 255 / 8%);
    color: $sidebar-text-active;
    text-decoration: none;
  }

  &[aria-current="page"] {
    background: $sidebar-accent;
    color: $sidebar-text-active;
  }
}

.sidebar__item-icon {
  font-size: $text-md;
  flex-shrink: 0;
  width: 20px;
  text-align: center;
}

.sidebar__footer {
  @include flex-between;
  padding: $space-4;
  border-top: 1px solid rgb(255 255 255 / 8%);
  flex-shrink: 0;
  gap: $space-2;
}

.sidebar__user {
  @include flex-start;
  gap: $space-3;
  min-width: 0;
}

.sidebar__user-avatar {
  width: 34px;
  height: 34px;
  border-radius: $radius-full;
  background: $sidebar-accent;
  color: white;
  @include flex-center;
  font-weight: $font-bold;
  font-size: $text-sm;
  flex-shrink: 0;
}

.sidebar__user-info {
  min-width: 0;
}

.sidebar__user-name {
  font-size: $text-sm;
  font-weight: $font-semibold;
  color: $sidebar-text-active;
  @include truncate;
  line-height: $line-height-tight;
}

.sidebar__user-role {
  font-size: $text-xs;
  color: $sidebar-text;
  @include truncate;
}

.sidebar__logout {
  background: transparent;
  border: none;
  cursor: pointer;
  color: $sidebar-text;
  padding: $space-2;
  border-radius: $radius-md;
  @include flex-center;
  transition: background $transition-fast, color $transition-fast;
  flex-shrink: 0;
  @include touch-target;

  &:hover {
    background: rgb(239 68 68 / 15%);
    color: #ef4444;
  }
}

// ── Mobile overlay ─────────────────────────────────────────
.sidebar-overlay {
  position: fixed;
  inset: 0;
  background: rgb(0 0 0 / 50%);
  z-index: calc(#{$z-sticky} - 1);

  @include lg {
    display: none;
  }
}

// ── Main area ──────────────────────────────────────────────
.main-wrapper {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  margin-inline-start: $sidebar-width;
  transition: margin-inline-start $transition-base;

  @include max-lg {
    margin-inline-start: 0;
  }

  .sidebar--collapsed ~ & {
    margin-inline-start: $sidebar-collapsed;
  }
}

// ── Topbar ─────────────────────────────────────────────────
.topbar {
  position: sticky;
  top: 0;
  @include flex-between;
  gap: $space-4;
  height: $topbar-height;
  padding-inline: $space-6;
  background: $topbar-bg;
  border-bottom: 1px solid $topbar-border;
  z-index: $z-base;
  flex-shrink: 0;
}

.topbar__menu-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  color: $color-text-secondary;
  padding: $space-2;
  border-radius: $radius-md;
  @include flex-center;
  @include touch-target;
  transition: background $transition-fast, color $transition-fast;
  flex-shrink: 0;

  &:hover {
    background: $color-surface-raised;
    color: $color-text;
  }

  .pi { font-size: $text-lg; }
}

.topbar__breadcrumb {
  flex: 1;
  min-width: 0;
}

.breadcrumb {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: $space-2;
  list-style: none;
  font-size: $text-sm;
  @include truncate;

  &__item {
    display: flex;
    align-items: center;
    gap: $space-2;
    @include truncate;

    &::before {
      content: '/';
      color: $color-text-muted;
    }

    &:first-child::before { display: none; }

    a {
      color: $color-text-secondary;
      &:hover { color: $color-primary; }
    }

    span { color: $color-text; font-weight: $font-medium; }
  }
}

.topbar__actions {
  @include flex-start;
  gap: $space-4;
  flex-shrink: 0;
}

.topbar__store-badge {
  @include flex-start;
  gap: $space-2;
  font-size: $text-sm;
  color: $color-text-secondary;
  background: $color-surface-raised;
  padding: $space-1 $space-3;
  border-radius: $radius-full;
  border: 1px solid $color-border;

  @include max-md { display: none; }
}

.topbar__clock {
  font-size: $text-sm;
  font-weight: $font-medium;
  color: $color-text-secondary;
  font-variant-numeric: tabular-nums;

  @include max-sm { display: none; }
}

// ── Page content ───────────────────────────────────────────
.page-content {
  flex: 1;
  padding: $space-6;
  overflow-x: hidden;

  @include max-md {
    padding: $space-4;
  }
}
</style>
