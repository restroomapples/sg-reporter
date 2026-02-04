# 🚀 Quick Start Guide

## Get Running in 3 Steps

### 1. Install Dependencies
```bash
cd shotgrid-reporter
npm install
```

### 2. Start Development Server
```bash
npm run dev
```

### 3. Open Your Browser
Navigate to **http://localhost:3000**

---

## 🎯 Try It Out

### Quick Test Report

1. **Select Entity Type**: Choose "Shot" from the dropdown
2. **Select Fields**: Click "Select fields..." and choose:
   - Shot Code
   - Status
   - Cut Duration
3. **Group By**: Click "No grouping" and select:
   - Sequence
   - Status
4. **Add Aggregation**: 
   - Click "+ Add" 
   - Select field "sg_cut_duration"
   - Check "Sum" and "Average"
5. **Run Report**: Click the blue "Run Report" button
6. **View Results**: Switch to the "Results" tab to see your grouped data

---

## 📊 What You'll See

The mock data includes:
- 100 Shots across 4 sequences
- 50 Assets of different types
- 200 Tasks
- 150 Versions

All with realistic ShotGrid structure!

---

## 🔄 Replacing Mock Data

When you're ready to connect to real ShotGrid:

1. Open `src/lib/mockApi.js`
2. Replace each function with real API calls
3. See the main README.md for detailed instructions

---

## 💡 Key Features to Try

- **Save Templates**: After running a report, click "Save as Template"
- **Load Templates**: Go to "Templates" tab to reload saved reports
- **Export**: Try the "Export" button (currently shows mock results)
- **Sorting**: Click column headers to sort results
- **Multiple Grouping**: Try grouping by 2-3 fields to see nested groups

---

## 🛠️ Project Structure

```
shotgrid-reporter/
├── src/lib/mockApi.js          👈 Replace this with real ShotGrid calls
├── src/components/QueryBuilder/ - All the UI for building queries
├── src/components/ReportTable/  - TanStack Table implementation
├── src/hooks/useReportData.js   - TanStack Query hooks
└── src/App.jsx                  - Main application
```

---

## 📝 Notes

- The mock API has a simulated delay to mimic real API calls
- All data resets when you refresh the page
- Templates are stored in memory (not persisted)

---

## 🐛 Troubleshooting

**Port already in use?**
```bash
# Change port in vite.config.js or kill process on 3000
lsof -ti:3000 | xargs kill
```

**Dependencies not installing?**
```bash
# Try clearing npm cache
npm cache clean --force
npm install
```

---

## 📚 Next Steps

1. Read the full README.md for architecture details
2. Check out the mock data structure in `src/lib/mockApi.js`
3. Explore the Radix UI components we're using
4. Review TanStack Table docs for advanced features

Happy reporting! 🎉
