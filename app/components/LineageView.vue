<template>
  <div class="lineage-view">
    <h3 v-if="title">{{ title }}</h3>
    <div class="chain">
      <div
        v-for="(node, index) in nodes"
        :key="index"
        class="node-wrapper"
      >
        <div class="node" :class="{ active: node.active, clickable: node.link }" @click="navigateTo(node)">
          <span class="node-icon">{{ node.icon }}</span>
          <span class="node-label">{{ node.label }}</span>
          <span class="node-value">{{ node.value }}</span>
        </div>
        <div v-if="index < nodes.length - 1" class="arrow">→</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface LineageNode {
  icon: string
  label: string
  value: string
  active?: boolean
  link?: string
}

const props = defineProps<{
  title?: string
  nodes: LineageNode[]
}>()

const router = useRouter()

function navigateTo(node: LineageNode) {
  if (node.link) {
    router.push(node.link)
  }
}
</script>

<style scoped>
.lineage-view {
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 8px;
}

.lineage-view h3 {
  margin: 0 0 1rem;
  font-size: 0.9375rem;
}

.chain {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.node-wrapper {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.node {
  padding: 0.5rem 0.75rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  text-align: center;
  min-width: 80px;
}

.node.active {
  background: #e3f2fd;
  border-color: var(--color-primary);
}

.node.clickable {
  cursor: pointer;
}

.node.clickable:hover {
  background: #f0f0f0;
}

.node-icon {
  display: block;
  font-size: 1.25rem;
  margin-bottom: 0.25rem;
}

.node-label {
  display: block;
  font-size: 0.625rem;
  color: #888;
  text-transform: uppercase;
}

.node-value {
  display: block;
  font-size: 0.75rem;
  font-weight: 500;
  margin-top: 0.125rem;
}

.arrow {
  font-size: 1.25rem;
  color: #888;
}
</style>
