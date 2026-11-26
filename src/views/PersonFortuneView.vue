<script setup lang="ts">
import { useRoute } from 'vue-router'
import HomeView from './HomeView.vue'

const route = useRoute()
</script>

<template>
  <HomeView :key="String(route.params.id)" :person-id="String(route.params.id)" />
</template>
