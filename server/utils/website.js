const path = require('path')
const express = require('express')
const helmet = require('helmet')

const DIST = path.join(__dirname, '..', '..', 'client', 'dist')

// Security rules for the website itself: its own files, Google login, Google Fonts, and covers from any https address
const headers = helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
      frameSrc: ['https://accounts.google.com/gsi/'],
      // the service worker downloads the fonts itself, which counts as "connect"
      connectSrc: ["'self'", 'https://accounts.google.com/gsi/', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style', 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      // lets the site be tried on http://localhost
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
    },
  },
  // Google's login window needs to report back, and to know which site opened it
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
})

// Serves the built website (client/dist) from the API server, so everything has one address
const serveWebsite = (app) => {
  const files = express.static(DIST, {
    setHeaders: (res, file) => {
      // files in assets/ get a new name whenever they change; the rest must always be checked
      res.setHeader('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache')
    },
  })
  const isPage = (req) => ['GET', 'HEAD'].includes(req.method) && !/^\/api(\/|$)/.test(req.path)
  app.use((req, res, next) => (isPage(req) ? headers(req, res, () => files(req, res, next)) : next()))
  // pages such as /book/123 are drawn by the website; a missing file such as /x.js is still a 404
  app.use((req, res, next) => {
    if (!isPage(req) || path.extname(req.path)) return next()
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(path.join(DIST, 'index.html'))
  })
}

module.exports = { serveWebsite }
