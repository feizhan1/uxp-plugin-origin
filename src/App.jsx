import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom'
import './App.css'
import TodoList from './panels/TodoList.jsx'


// 主应用组件
function App() {
  return (
    <Router>
      <div className="app">
        <Routes>
          <Route path="/todo-list" element={<TodoList />} />
        </Routes>
      </div>
    </Router>
  )
}

export default App
