import { defineGissenConfig } from 'gissen'
import Hero from './components/Hero.vue'

export default defineGissenConfig({
  components: {
    Hero: {
      fields: {
        title: { type: 'text', label: 'Title' },
        subtitle: { type: 'textarea', label: 'Subtitle' },
      },
      defaultProps: { title: 'Build pages visually', subtitle: 'Drag and drop your own Vue components.' },
      render: Hero,
    },
  },
})
