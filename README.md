# CSE Department Library, ASIET

A library management website for the Department of Computer Science & Engineering, Adi Shankara Institute of Engineering and Technology, Kalady.

**Live demo:** https://29-ark.github.io/cse-department-library/

## What it does

- **Catalogue (OPAC):** search by title, author, ISBN, subject or KTU course code, see which copies are on the shelf, and reserve a book that is out.
- **Circulation:** issue, return and renew books, with loan limits, due dates, the book bank and overdue fines.
- **Members:** students by batch and semester, faculty and staff, with CSV import and export.
- **Reservations, overdue books and fines, gate register, reports, e-resources and question papers, notices and settings.**
- **Two views:** librarian and student.

## About this demo

This is a demo copy. It opens with sample books and made-up members, and every change is saved only in the visitor's own browser, so each visitor has a separate copy. The shared, multi-user version runs as a Claude artifact.

## Files

- `index.html`: the whole site in one page
- `assets/asiet-logo.png`: college logo
- `src/`: source parts (`head.html`, `core.js`, `ui.js`); run `bash src/build.sh` to rebuild `index.html`
- `src/test/`: Node test scripts (`node src/test/ui.test.js index.html`)
