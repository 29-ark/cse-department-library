cd "$(dirname "$0")" && { cat head.html; echo '<script>{'; cat core.js; cat ui.js; echo '}</script>'; echo '</body></html>'; } > ../index.html && wc -c ../index.html
