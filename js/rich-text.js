import { Editor, StarterKit } from '../vendor/tiptap/tiptap.js'

/**
 * Alpine component for WYSIWYG fields inside Livewire forms.
 *
 *   <div x-data="richText({ path: 'content.body', toolbar: 'full' })" wire:ignore> <div x-ref="editor"></div> </div>
 *
 * The editor instance is kept outside Alpine's reactive state (ProseMirror
 * breaks when proxied). Changes are written to Livewire without a request;
 * they are sent with the next action (e.g. "Save").
 */
export default function richText({ path, toolbar = 'basic' }) {
    let editor = null

    return {
        toolbar,
        active: {},

        init() {
            editor = new Editor({
                element: this.$refs.editor,
                extensions: [
                    StarterKit.configure({
                        heading: { levels: [2, 3, 4] },
                        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
                    }),
                ],
                content: this.$wire.$get(path) || '',
                editorProps: {
                    attributes: {
                        class: 'rich-text min-h-32 px-3 py-2 focus:outline-none',
                        'aria-multiline': 'true',
                        role: 'textbox',
                    },
                },
                onUpdate: () => {
                    this.$wire.$set(path, editor.isEmpty ? '' : editor.getHTML(), false)
                },
                onTransaction: () => this.refresh(),
            })

            this.refresh()
        },

        destroy() {
            editor?.destroy()
            editor = null
        },

        refresh() {
            if (! editor) return

            this.active = {
                bold: editor.isActive('bold'),
                italic: editor.isActive('italic'),
                underline: editor.isActive('underline'),
                strike: editor.isActive('strike'),
                link: editor.isActive('link'),
                bulletList: editor.isActive('bulletList'),
                orderedList: editor.isActive('orderedList'),
                h2: editor.isActive('heading', { level: 2 }),
                h3: editor.isActive('heading', { level: 3 }),
                blockquote: editor.isActive('blockquote'),
                codeBlock: editor.isActive('codeBlock'),
            }
        },

        toggle(mark) {
            let chain = editor.chain().focus()

            switch (mark) {
                case 'bold': chain.toggleBold(); break
                case 'italic': chain.toggleItalic(); break
                case 'underline': chain.toggleUnderline(); break
                case 'strike': chain.toggleStrike(); break
                case 'bulletList': chain.toggleBulletList(); break
                case 'orderedList': chain.toggleOrderedList(); break
                case 'h2': chain.toggleHeading({ level: 2 }); break
                case 'h3': chain.toggleHeading({ level: 3 }); break
                case 'blockquote': chain.toggleBlockquote(); break
                case 'codeBlock': chain.toggleCodeBlock(); break
                case 'hr': chain.setHorizontalRule(); break
                case 'undo': chain.undo(); break
                case 'redo': chain.redo(); break
            }

            chain.run()
        },

        link() {
            let previous = editor.getAttributes('link').href || ''
            let url = window.prompt('Link URL (leave empty to remove the link)', previous)

            if (url === null) return

            if (url.trim() === '') {
                editor.chain().focus().extendMarkRange('link').unsetLink().run()
            } else {
                editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run()
            }
        },
    }
}
