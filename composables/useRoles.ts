// useRoles composable
import { ref } from 'vue'
import { useToast } from 'primevue/usetoast'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { RoleService } from '~/application/services/RoleService'
import type { Role } from '~/domain/entities/User'
import type { CreateRoleDto, UpdateRoleDto } from '~/application/dto/index'
import { useAuthStore } from '~/stores/authStore'
import { DomainError } from '~/domain/errors/DomainErrors'

export function useRoles() {
  const toast  = useToast()
  const auth   = useAuthStore()
  const roles  = ref<Role[]>([])
  const isLoading = ref(false)

  function svc() { return getServiceSync<RoleService>(TOKENS.RoleService) }
  const actor = () => ({ id: auth.currentUser?.userId, name: auth.currentUser?.username })

  async function load() {
    isLoading.value = true
    try { roles.value = await svc().getAll() }
    catch (err) { toastError(err) }
    finally { isLoading.value = false }
  }

  async function create(dto: CreateRoleDto): Promise<Role | null> {
    try {
      const role = await svc().create(dto, actor().id, actor().name)
      toast.add({ severity: 'success', summary: 'Role Created', detail: `"${role.name}" created.`, life: 3000 })
      return role
    } catch (err) { toastError(err); return null }
  }

  async function update(dto: UpdateRoleDto): Promise<Role | null> {
    try {
      const role = await svc().update(dto, actor().id, actor().name)
      toast.add({ severity: 'success', summary: 'Role Updated', life: 3000 })
      return role
    } catch (err) { toastError(err); return null }
  }

  async function remove(id: string): Promise<boolean> {
    try {
      await svc().delete(id, actor().id, actor().name)
      toast.add({ severity: 'success', summary: 'Role Deleted', life: 3000 })
      return true
    } catch (err) { toastError(err); return false }
  }

  function toastError(err: unknown) {
    toast.add({ severity: 'error', summary: 'Error', detail: err instanceof DomainError ? err.message : 'Unexpected error', life: 5000 })
    if (!(err instanceof DomainError)) console.error(err)
  }

  return { roles, isLoading, load, create, update, remove }
}
