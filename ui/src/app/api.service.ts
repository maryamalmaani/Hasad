import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private base = environment.apiUrl;
  constructor(private http: HttpClient) {}

  list<T>(res: string) { return this.http.get<T[]>(`${this.base}/${res}`); }
  get<T>(path: string) { return this.http.get<T>(`${this.base}/${path}`); }
  post<T>(path: string, body: any) { return this.http.post<T>(`${this.base}/${path}`, body); }
  put<T>(path: string, body: any) { return this.http.put<T>(`${this.base}/${path}`, body); }
  create(res: string, body: any) { return this.http.post(`${this.base}/${res}`, body); }
  update(res: string, id: number, body: any) { return this.http.put(`${this.base}/${res}/${id}`, body); }
  remove(res: string, id: number) { return this.http.delete(`${this.base}/${res}/${id}`); }
}
