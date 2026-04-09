<template>
  <q-layout view="lHh Lpr lFf">
    <q-page-container style="padding: 0 !important">
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts"></script>

<style>
.q-page-container {
  padding: 0 !important;
}

.q-layout {
  background: transparent !important;
}
</style>
