<template>
  <!-- disabled through aria-disabled, so the button stays focusable and its title (the reason) reachable -->
  <Button
    variant="text"
    :icon="icon"
    :class="{ active: active, 'sidebar__button--disabled': disabled }"
    :aria-disabled="disabled || undefined"
    class="sidebar__button"
    @click="!disabled && $emit('toggle', !active)"
    ><slot></slot
  ></Button>
</template>
<script setup lang="ts">
import Button from 'primevue/button'

defineProps({
  icon: String,
  active: Boolean,
  disabled: Boolean
})

defineEmits<{ toggle: [active: boolean] }>()
</script>

<style>
@reference "tailwindcss";

.sidebar__button {
  @apply w-auto p-1.5;

  .p-button-icon {
    opacity: 0.6;
  }

  &.active {
    @apply bg-gray-300;

    .p-button-icon {
      opacity: 0.8;
    }
  }

  &.sidebar__button--disabled {
    cursor: default;

    &:hover {
      background: transparent;
    }

    .p-button-icon {
      opacity: 0.25;
    }
  }
}
</style>
