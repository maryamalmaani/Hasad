using ExamManager.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamManager.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public abstract class CrudController<T> : ControllerBase where T : class, IEntity
{
    protected readonly AppDb Db;
    protected CrudController(AppDb db) => Db = db;

    // Who may do what. Controllers override these.
    protected virtual string[] ReadRoles => Roles.Staff;
    protected virtual string[] WriteRoles => Roles.Staff;
    protected virtual string[] DeleteRoles => new[] { Roles.Admin };
    protected bool Can(string[] roles) => roles.Any(r => User.IsInRole(r));

    [HttpGet]
    public virtual async Task<ActionResult<List<T>>> GetAll()
    {
        if (!Can(ReadRoles)) return Forbid();
        return await Db.Set<T>().AsNoTracking().ToListAsync();
    }

    [HttpGet("{id:int}")]
    public virtual async Task<ActionResult<T>> Get(int id)
    {
        if (!Can(ReadRoles)) return Forbid();
        var e = await Db.Set<T>().FindAsync(id);
        if (e is null) return NotFound();
        return e;
    }

    [HttpPost]
    public virtual async Task<ActionResult<T>> Create(T entity)
    {
        if (!Can(WriteRoles)) return Forbid();
        entity.Id = 0;
        Db.Add(entity);
        await Db.SaveChangesAsync();
        return entity;
    }

    [HttpPut("{id:int}")]
    public virtual async Task<IActionResult> Update(int id, T entity)
    {
        if (!Can(WriteRoles)) return Forbid();
        var existing = await Db.Set<T>().FindAsync(id);
        if (existing is null) return NotFound();
        entity.Id = id;
        Db.Entry(existing).CurrentValues.SetValues(entity);
        await Db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public virtual async Task<IActionResult> Delete(int id)
    {
        if (!Can(DeleteRoles)) return Forbid();
        var existing = await Db.Set<T>().FindAsync(id);
        if (existing is null) return NotFound();
        Db.Remove(existing);
        await Db.SaveChangesAsync();
        return NoContent();
    }
}
