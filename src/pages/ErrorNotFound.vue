<template>
  <q-page>
    <div class="app-container app-container--narrow fade-up">
      <div class="app-panel">
        <EmptyState icon="explore_off" title="Page not found" text="The page you're looking for doesn't exist or has moved.">
          <q-btn unelevated color="primary" icon="home" label="Back to the app" to="/" />
        </EmptyState>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import EmptyState from 'src/components/ui/EmptyState.vue'
</script>
