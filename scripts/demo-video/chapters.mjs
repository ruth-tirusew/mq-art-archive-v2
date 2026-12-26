// The words and the clicks of the training video. Edit this file to change what the video says; the
// recorder (record.mjs) never needs to change for that.
//
// A chapter is { id, audience, title, subtitle, steps }.
//   audience: which cuts include it. 'bd' = people who invite artists, 'artist' = the artists themselves.
//   requires: 'artist' | 'admin' = the demo login this chapter needs. Without it the chapter is skipped.
//
// A step is one beat of the video:
//   say:   the narration. It shows as a caption and sets how long the beat lasts (reading speed).
//   do:    actions performed while the caption is up, in order:
//            ['goto', '/path']  ['click', selector]  ['hover', selector]  ['type', selector, text]
//            ['append', selector, text] (type on a new line at the end of a rich-text box)
//            ['scroll', px]  ['wait', ms]  ['highlight', selector]  ['press', key]  ['reveal', n]
//   slide: { heading, items?, foot? } shows an explainer card instead of the app (for steps that
//          would send email or upload files if run for real). `items` appear one by one.
//   app:   'web' (default) or 'admin': which site the 'goto' paths belong to.
//   hold:  minimum milliseconds for the beat.
//
// Nothing here saves or submits anything: typing into a form is shown and then abandoned.

export const chapters = [
	{
		id: 'welcome',
		audience: ['artist', 'bd'],
		title: 'Welcome to Artiv',
		subtitle: 'Show your work. Learn how to be found. Be discovered.',
		steps: [
			{
				app: 'web',
				do: [['goto', '/'], ['wait', 1200]],
				say: 'Artiv is a home for Ethiopian artists. Show your work, learn how to find funding and get seen, and be discovered by curators and the public.',
				hold: 5000
			},
			{
				do: [['goto', '/archive'], ['wait', 800]],
				say: 'Every artist gets a public profile with their portrait, their story and their work, all in one page they can share.',
				hold: 4500
			},
			{
				do: [['goto', '/wiki'], ['wait', 800]],
				say: 'And there is a growing knowledge base: practical guides on funding, contracts, pricing and visibility, written for artists here.',
				hold: 4500
			},
			{
				slide: {
					heading: 'In this video',
					items: [
						'For the team: how to invite an artist',
						'For artists: join, apply, and hear back',
						'Your studio: profile, works, and your public page',
						'Your account: password and email'
					]
				},
				say: 'In the next few minutes: how we invite artists, how you join and apply, and how to run your own page once you are in.',
				hold: 6000
			}
		]
	},

	{
		id: 'invite',
		audience: ['bd'],
		title: 'For the team: inviting an artist',
		subtitle: 'Admin app, Invites',
		steps: [
			{
				slide: {
					heading: 'Before you invite',
					items: [
						'The artist’s email address (the one they actually use)',
						'Their name, and a handle if you already agreed one',
						'Tell them what to have ready: a clear photo of themselves and at least five images of their work'
					]
				},
				say: 'Before you invite someone, have their email address. A name and a profile handle are optional, but if you agree a handle with them, we reserve it for them.',
				hold: 7000
			},
			{
				requires: 'admin',
				app: 'admin',
				do: [['goto', '/invites'], ['wait', 1500]],
				say: 'In the admin app, open Invites. This list shows every invitation and whether it is waiting, used, expired or cancelled.',
				hold: 5000
			},
			{
				requires: 'admin',
				app: 'admin',
				do: [['highlight', 'input[type="email"]'], ['wait', 600], ['type', 'input[type="email"]', 'new.artist@example.com']],
				say: 'Type the artist’s email, add their name, then send. If that email already has an Artiv account, you will be told straight away and nothing is sent.',
				hold: 7000
			},
			{
				slide: {
					heading: 'What happens to an invite',
					items: [
						'The artist gets one email with a personal link',
						'The link works once and expires after 14 days',
						'Not opened? Use Resend. Sent to the wrong person? Use Revoke',
						'Their account is created already verified'
					]
				},
				say: 'The artist gets one email with a personal link. It works once and lasts 14 days. If it is not opened you can resend it, and if it went to the wrong person you can cancel it.',
				hold: 8000
			}
		]
	},

	{
		id: 'join',
		audience: ['artist', 'bd'],
		title: 'For artists: opening your invitation',
		subtitle: 'Create your account in one step',
		steps: [
			{
				slide: {
					heading: 'Your invitation',
					items: [
						'Open the link in your email',
						'Choose a password (use the eye button to check what you typed)',
						'Or sign in with Google, if it is the same email address',
						'You are in, and your email is already verified'
					]
				},
				say: 'Open the link in your email and choose a password. The eye button lets you check what you typed. You can also use Google, if it is the same address.',
				hold: 8000
			}
		]
	},

	{
		id: 'apply',
		audience: ['artist', 'bd'],
		title: 'For artists: your application',
		subtitle: 'About you, your answers, your art, review',
		steps: [
			{
				slide: {
					heading: 'Step 1: About you',
					items: ['Your artist name: a studio or stage name is fine', 'Your profile address, like artiv.et/@yourname', 'We check the address is free as you type']
				},
				say: 'Step one: your artist name, and the address for your page. We check it is free as you type.',
				hold: 5500
			},
			{
				slide: {
					heading: 'Step 2: Your answers',
					items: [
						'Only one question is required: your permission to publish',
						'Everything else is optional, and your answers save as you go',
						'Short on time? Finish it later from your studio',
						'Answer in English, Amharic, or both'
					]
				},
				say: 'Step two: a few questions about you and your work. Only one is required, your permission to publish. Everything else is optional, it saves as you go, and you can finish it later.',
				hold: 8500
			},
			{
				slide: {
					heading: 'Step 3: Your photo and your art',
					items: [
						'A clear photo of yourself: it becomes your profile photo',
						'At least five pieces of your work, up to twenty',
						'A title for each piece; medium and year are optional',
						'JPEG, PNG or WebP, up to 10 MB each'
					]
				},
				say: 'Step three: a clear photo of yourself, and at least five pieces of your work, each with a title. Pictures stay on your device until you press Submit, so you can change your mind, and if you refresh the page they are still there.',
				hold: 10000
			},
			{
				slide: {
					heading: 'Step 4: Review and submit',
					items: ['Check everything on one page', 'Press Submit: that is when your images are uploaded']
				},
				say: 'Step four: check everything on one page, then press Submit.',
				hold: 4500
			}
		]
	},

	{
		id: 'after',
		audience: ['artist', 'bd'],
		title: 'After you submit',
		subtitle: 'What happens next',
		steps: [
			{
				slide: {
					heading: 'What happens next',
					items: [
						'Our team reviews your photo, your work and your answers',
						'You get an email with the decision, usually within a few days',
						'Approved: your page goes live straight away, with your work on it',
						'Not yet: you see a note from us and can apply again'
					]
				},
				say: 'Our team looks at your work and replies by email, usually within a few days. If you are approved, your page goes live straight away. If not yet, you will see a note from us explaining why, and you can apply again.',
				hold: 10000
			}
		]
	},

	{
		id: 'studio',
		audience: ['artist'],
		requires: 'artist',
		title: 'Your studio',
		subtitle: 'Where you manage your page',
		steps: [
			{
				do: [['login'], ['goto', '/studio'], ['wait', 1500]],
				say: 'Once you are approved, sign in and open your studio. The overview shows what is done and what is left to finish.',
				hold: 5500
			},
			{
				do: [['goto', '/studio/profile'], ['wait', 1500]],
				say: 'Profile is where you describe yourself: your tagline, your bio, where you are based, and how people can reach you.',
				hold: 5000
			},
			{
				do: [['click', '.rte-content'], ['append', '.rte-content', 'I paint light and memory in Addis Ababa.']],
				say: 'The bio has a simple editor. Add headings, bold, lists and links, the same way you would in a document.',
				hold: 5500
			},
			{
				do: [['highlight', '[role="toolbar"]'], ['wait', 1200]],
				say: 'Nothing is saved until you press Save, and you choose when your page is public.',
				hold: 4000
			},
			{
				do: [['goto', '/studio/posts'], ['wait', 1500]],
				say: 'Posts are your works. Add a piece, give it a title, medium, year and a few words about it, then publish it when it is ready.',
				hold: 5500
			},
			{
				do: [['goto', '/studio/answers'], ['wait', 1500], ['scroll', 500]],
				say: 'Questions holds the answers from your application. Add to them any time, and they show on your page.',
				hold: 5000
			}
		]
	},

	{
		id: 'page',
		audience: ['artist', 'bd'],
		title: 'Your public page',
		subtitle: 'What visitors see',
		steps: [
			{
				do: [['goto', '/artists/{handle}'], ['wait', 1500]],
				say: 'This is your public page. Visitors see your photo, your tagline and your bio first.',
				hold: 5000
			},
			{
				do: [['scroll', 700], ['wait', 600]],
				say: 'Below that, your work. Hover over a piece to see its details: the year, the medium, the size, and the palette.',
				hold: 5000
			},
			{
				do: [['hover', 'ul > li:first-child a.group']],
				say: 'Click a piece to see it full size.',
				hold: 3500
			},
			{
				do: [['goto', '/@{handle}'], ['wait', 1500]],
				say: 'And this is your short link, made to share on Telegram and Instagram: your photo, a few lines about you, and how to reach you.',
				hold: 5500
			}
		]
	},

	{
		id: 'account',
		audience: ['artist'],
		requires: 'artist',
		title: 'Your account',
		subtitle: 'Password and email',
		steps: [
			{
				do: [['goto', '/account'], ['wait', 1500]],
				say: 'Your account page is where you change your password and your email.',
				hold: 4500
			},
			{
				do: [['scroll', 300], ['click', 'button[aria-label="Show password"]']],
				say: 'Every password box has an eye button. Press it to see what you typed, and press it again to hide it.',
				hold: 5000
			},
			{
				slide: {
					heading: 'Forgot your password?',
					items: ['On the sign-in page, choose “Forgot password”', 'We email you a link that works for one hour']
				},
				say: 'If you ever forget your password, choose Forgot password on the sign-in page, and we will email you a link.',
				hold: 5500
			}
		]
	},

	{
		id: 'outro',
		audience: ['artist', 'bd'],
		title: 'That’s it',
		subtitle: 'Questions? Talk to your Artiv contact.',
		steps: [
			{
				slide: {
					heading: 'Remember',
					items: [
						'Have ready: a photo of yourself and five or more pieces of work',
						'Only one question is required. The rest can wait',
						'Your page goes live when you are approved'
					]
				},
				say: 'To get started, have a photo of yourself and at least five pieces of your work ready. Only one question is required, and the rest can wait. Welcome to Artiv.',
				hold: 8000
			}
		]
	}
];
