import './style.css';
// 入口：挂载根组件
import { App } from './app';

const root = document.getElementById('app');
if (!root) throw new Error('缺少 #app 挂载点');

const app = new App(root);
app.start();
