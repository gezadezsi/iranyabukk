// Admin entry point. Alpine.js is bundled and started by Livewire
// (@livewireScripts in layouts/admin.blade.php), so it is not imported here;
// components are registered on "alpine:init".
import richText from './rich-text.js'

document.addEventListener('alpine:init', () => {
    window.Alpine.data('richText', richText)
})
