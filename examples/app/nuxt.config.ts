export default defineNuxtConfig({
  app: {
    head: {
      title: "Example Nuxt App behind Traefik"
    }
  },
  nitro: {
    preset: "node-server"
  }
});

